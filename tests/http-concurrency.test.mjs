import assert from "node:assert/strict";
import { once } from "node:events";
import { request } from "node:http";
import { test } from "node:test";
import { createMcpHttpServer } from "../dist/server.js";
import { loadPolicy } from "../dist/yaml.js";

test("concurrent MCP requests are limited per verified user", async (t) => {
  const policy = loadPolicy("config/policy.example.yaml");
  const userOne = "11111111-1111-1111-1111-111111111111";
  const userTwo = "22222222-2222-2222-2222-222222222222";
  let authenticated = 0;
  let allStarted;
  const started = new Promise((resolve) => {
    allStarted = resolve;
  });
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

  async function send(token) {
    return await fetch(url, {
      method: "POST",
      headers: {
        ...headers,
        Authorization: `Bearer ${token}`,
        "Content-Type": "text/plain",
      },
      body: "test",
    });
  }

  const limited = await send("one");
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("retry-after"), "1");
  await limited.text();

  // A different user is admitted, then rejected by the content-type check.
  const other = await send("two");
  assert.equal(other.status, 415);
  await other.text();

  for (const req of held) req.end("!");
  assert.deepEqual(await Promise.all(completed), [400, 400, 400, 400]);

  const recovered = await send("one");
  assert.equal(recovered.status, 415);
  await recovered.text();
});
