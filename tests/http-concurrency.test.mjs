import assert from "node:assert/strict";
import { once } from "node:events";
import { request } from "node:http";
import { test } from "node:test";
import { createMcpHttpServer } from "../dist/server.js";
import { loadPolicy } from "../dist/yaml.js";

test("per-user request limit", { timeout: 10_000 }, async (t) => {
  const policy = loadPolicy("config/policy.example.yaml");
  const userOne = "11111111-1111-1111-1111-111111111111";
  const userTwo = "22222222-2222-2222-2222-222222222222";
  let authenticated = 0;
  const events = [];
  const { promise: started, resolve: allStarted } = Promise.withResolvers();
  const server = createMcpHttpServer(
    {
      policy,
      publicUrl: new URL("https://mcp.example.test/mcp"),
      audience: "33333333-3333-3333-3333-333333333333",
      downloadHosts: new Set(),
    },
    {
      authenticate: async (assertion) => {
        if (assertion !== "one" && assertion !== "two")
          throw new Error("Invalid test token.");
        if (assertion === "one" && ++authenticated === 4) allStarted();
        return {
          assertion,
          identity: {
            tenant_id: policy.tenant_id,
            user_id: assertion === "one" ? userOne : userTwo,
            group_ids: null,
          },
        };
      },
      exchange: async () => {
        throw new Error("Unexpected provider call.");
      },
      audit: () => {},
      requestAudit: (requestId, status, authentication) => {
        events.push({ requestId, status, authentication });
        if (status === 401) throw new Error("Unavailable audit sink.");
      },
    },
  );
  server.listen(0, "127.0.0.1");
  t.after(() => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });
  await once(server, "listening");
  const url = `http://127.0.0.1:${server.address().port}/mcp`;
  const headers = {
    Host: "mcp.example.test",
    Authorization: "Bearer one",
    "Content-Type": "application/json",
  };

  // Hold four authenticated requests open with incomplete request bodies.
  const held = [];
  const completed = [];
  for (let i = 0; i < 4; i++) {
    const req = request(url, { method: "POST", headers });
    held.push(req);
    completed.push(
      new Promise((resolve) => {
        req.on("response", (response) => {
          response.resume();
          response.on("end", () => resolve(response.statusCode));
        });
        req.on("error", () => resolve(0));
      }),
    );
    req.write("{");
  }
  t.after(() => {
    for (const req of held) req.destroy();
  });
  await started;

  function send(token) {
    return new Promise((resolve, reject) => {
      const req = request(
        url,
        {
          method: "POST",
          headers: {
            ...headers,
            Authorization: `Bearer ${token}`,
            "Content-Type": "text/plain",
          },
        },
        (response) => {
          response.resume();
          response.on("end", () =>
            resolve({
              status: response.statusCode,
              retryAfter: response.headers["retry-after"],
              requestId: response.headers["x-request-id"],
            }),
          );
        },
      );
      req.on("error", reject);
      req.end("test");
    });
  }

  const limited = await send("one");
  assert.equal(limited.status, 429);
  assert.equal(limited.retryAfter, "1");
  assert.match(limited.requestId, /^[0-9a-f-]{36}$/);
  assert.deepEqual(
    events.find((e) => e.requestId === limited.requestId),
    {
      requestId: limited.requestId,
      status: 429,
      authentication: "accepted",
    },
  );
  assert.equal((await send("invalid")).status, 401);

  // A different user is admitted, then rejected by the content-type check.
  assert.equal((await send("two")).status, 415);

  for (const req of held) req.end("!");
  assert.deepEqual(await Promise.all(completed), [400, 400, 400, 400]);

  assert.equal((await send("one")).status, 415);
  assert.equal(events.filter((e) => e.status === 401).length, 1);
  assert.equal(events.find((e) => e.status === 401).authentication, "rejected");
  assert.equal(new Set(events.map((e) => e.requestId)).size, events.length);
});

test("denied MCP calls correlate audit events without contacting Graph", async (t) => {
  const policy = loadPolicy("config/policy.example.yaml");
  const toolEvents = [];
  const httpEvents = [];
  let exchanges = 0;
  const server = createMcpHttpServer(
    {
      policy,
      publicUrl: new URL("https://mcp.example.test/mcp"),
      audience: "33333333-3333-3333-3333-333333333333",
      downloadHosts: new Set(),
    },
    {
      authenticate: async (assertion) => ({
        assertion,
        identity: {
          tenant_id: policy.tenant_id,
          user_id: "99999999-9999-9999-9999-999999999999",
          group_ids: null,
        },
      }),
      exchange: async () => {
        exchanges++;
        throw new Error("Unexpected provider call.");
      },
      audit: (tool, outcome, requestId) => {
        toolEvents.push({ tool, outcome, requestId });
      },
      requestAudit: (requestId, status, authentication) => {
        httpEvents.push({ requestId, status, authentication });
      },
    },
  );
  server.listen(0, "127.0.0.1");
  t.after(() => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });
  await once(server, "listening");
  const url = `http://127.0.0.1:${server.address().port}/mcp`;

  const result = await new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        method: "POST",
        headers: {
          Host: "mcp.example.test",
          Authorization: "Bearer mock-token",
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
          "X-Request-ID": "untrusted-client-id",
        },
      },
      (response) => {
        let body = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          body += chunk;
        });
        response.on("end", () =>
          resolve({
            status: response.statusCode,
            requestId: response.headers["x-request-id"],
            body: JSON.parse(body),
          }),
        );
      },
    );
    req.on("error", reject);
    req.end(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "list_resource_roots", arguments: {} },
      }),
    );
  });

  assert.equal(result.status, 200);
  assert.equal(result.body.result.isError, true);
  assert.match(result.requestId, /^[0-9a-f-]{36}$/);
  assert.notEqual(result.requestId, "untrusted-client-id");
  assert.equal(exchanges, 0);
  assert.deepEqual(toolEvents, [
    {
      tool: "list_resource_roots",
      outcome: "rejected",
      requestId: result.requestId,
    },
  ]);
  assert.deepEqual(httpEvents, [
    { requestId: result.requestId, status: 200, authentication: "accepted" },
  ]);
});

test("global request limit applies before authentication and recovers", {
  timeout: 10_000,
}, async (t) => {
  const policy = loadPolicy("config/policy.example.yaml");
  const { promise: saturated, resolve: allStarted } = Promise.withResolvers();
  const { promise: released, resolve: release } = Promise.withResolvers();
  let attempts = 0;
  const events = [];
  const server = createMcpHttpServer(
    {
      policy,
      publicUrl: new URL("https://mcp.example.test/mcp"),
      audience: "33333333-3333-3333-3333-333333333333",
      downloadHosts: new Set(),
    },
    {
      authenticate: async () => {
        if (++attempts === 8) allStarted();
        await released;
        throw new Error("Invalid test credential.");
      },
      exchange: async () => {
        assert.fail("Unexpected provider call.");
      },
      audit: () => {},
      requestAudit: (requestId, status, authentication) => {
        events.push({ requestId, status, authentication });
      },
    },
  );
  server.listen(0, "127.0.0.1");
  t.after(() => {
    release();
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });
  await once(server, "listening");
  const url = `http://127.0.0.1:${server.address().port}/mcp`;
  function send() {
    return new Promise((resolve, reject) => {
      const req = request(
        url,
        {
          method: "POST",
          agent: false,
          headers: {
            Host: "mcp.example.test",
            Authorization: "Bearer mock-token",
            "Content-Type": "application/json",
          },
        },
        (response) => {
          response.resume();
          response.on("end", () =>
            resolve({
              status: response.statusCode,
              retryAfter: response.headers["retry-after"],
              requestId: response.headers["x-request-id"],
            }),
          );
        },
      );
      req.on("error", reject);
      req.end("{}");
    });
  }
  const pending = Promise.all(Array.from({ length: 8 }, () => send()));
  // Observe failures even if an earlier assertion aborts this test.
  void pending.catch(() => {});
  await saturated;
  const limited = await send();
  assert.equal(limited.status, 503);
  assert.equal(limited.retryAfter, "1");
  assert.equal(attempts, 8);
  assert.deepEqual(
    events.find((event) => event.requestId === limited.requestId),
    {
      requestId: limited.requestId,
      status: 503,
      authentication: "not_attempted",
    },
  );
  release();
  assert.ok((await pending).every((response) => response.status === 401));
  assert.equal((await send()).status, 401);
  assert.equal(attempts, 9);
});
