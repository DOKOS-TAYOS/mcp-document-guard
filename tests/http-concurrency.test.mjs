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
      requestAudit: (requestId, status) => {
        events.push({ requestId, status });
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
    },
  );
  assert.equal((await send("invalid")).status, 401);

  // A different user is admitted, then rejected by the content-type check.
  assert.equal((await send("two")).status, 415);

  for (const req of held) req.end("!");
  assert.deepEqual(await Promise.all(completed), [400, 400, 400, 400]);

  assert.equal((await send("one")).status, 415);
  assert.equal(events.filter((e) => e.status === 401).length, 1);
  assert.equal(new Set(events.map((e) => e.requestId)).size, events.length);
});
