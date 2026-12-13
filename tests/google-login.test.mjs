import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";

test("Google loopback OAuth callback rejects invalid state and sets security headers", {
  timeout: 10_000,
}, async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "guard-oauth-"));
  const client = join(directory, "client.json");
  const output = join(directory, "credential.json");
  await writeFile(
    client,
    JSON.stringify({
      installed: {
        client_id: "fixture.apps.googleusercontent.com",
        client_secret: "fictional-client-secret",
      },
    }),
  );
  const child = spawn(
    process.execPath,
    ["dist/google-login.js", client, output],
    {
      stdio: ["ignore", "ignore", "pipe"],
    },
  );
  const closed = once(child, "close");
  t.after(async () => {
    child.kill();
    await closed;
    await rm(directory, { recursive: true, force: true });
  });
  const lines = createInterface({ input: child.stderr });
  let authorization;
  for await (const line of lines) {
    if (line.startsWith("https://accounts.google.com/")) {
      authorization = new URL(line);
      break;
    }
  }
  assert.ok(authorization);
  const callback = new URL(authorization.searchParams.get("redirect_uri"));
  const state = authorization.searchParams.get("state");
  assert.ok(state);
  callback.searchParams.set("state", "wrong");
  callback.searchParams.set("code", "fictional-code");
  const rejected = await fetch(callback);
  assert.equal(rejected.status, 400);
  assert.equal(rejected.headers.get("cache-control"), "no-store");
  assert.equal(rejected.headers.get("referrer-policy"), "no-referrer");
  assert.equal(rejected.headers.get("x-content-type-options"), "nosniff");
  const csp = rejected.headers.get("content-security-policy");
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'none'/);
  assert.match(csp, /frame-ancestors 'none'/);

  // Finish with a simulated denial, never exchange a code with Google.
  callback.searchParams.set("state", state);
  callback.searchParams.delete("code");
  callback.searchParams.set("error", "access_denied");
  assert.equal((await fetch(callback)).status, 400);
  assert.deepEqual(await closed, [1, null]);
});
