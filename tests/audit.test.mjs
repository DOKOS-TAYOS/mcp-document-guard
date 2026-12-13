import assert from "node:assert/strict";
import { test } from "node:test";
import { createAudit, createRequestAudit } from "../dist/audit.js";

test("audit modes emit only timestamp, tool and outcome as one JSON line per event", () => {
  for (const [mode, expected] of [
    ["all", ["success", "partial", "rejected", "limited", "error"]],
    ["problems", ["partial", "rejected", "limited", "error"]],
    ["off", []],
  ]) {
    const lines = [];
    const audit = createAudit(mode, (line) => lines.push(line));
    audit("fetch", "success");
    audit("search", "partial");
    audit("list_resource_roots", "rejected");
    audit("search_files", "limited");
    audit("read_file", "error");
    const events = lines.map((line) => JSON.parse(line));
    assert.deepEqual(
      events.map(({ outcome }) => outcome),
      expected,
    );
    for (const event of events) {
      assert.deepEqual(Object.keys(event), [
        "event",
        "time",
        "tool",
        "outcome",
      ]);
      assert.equal(event.event, "sharepoint_tool");
      assert.equal(new Date(event.time).toISOString(), event.time);
    }
  }
  assert.throws(() => createAudit("verbose", () => {}), /Invalid AUDIT_MODE/);
});

test("Google tool audit identifies its provider without additional data", () => {
  const lines = [];
  const audit = createAudit(
    "problems",
    (line) => {
      lines.push(line);
    },
    "google_drive_tool",
  );
  audit("read_file", "success");
  audit("read_file", "rejected");
  assert.equal(lines.length, 1);
  const event = JSON.parse(lines[0]);
  assert.deepEqual(Object.keys(event), ["event", "time", "tool", "outcome"]);
  assert.equal(event.event, "google_drive_tool");
  assert.equal(event.tool, "read_file");
  assert.equal(event.outcome, "rejected");
});

test("request audit filters status codes and records no request data", () => {
  const requestId = "11111111-1111-4111-8111-111111111111";
  for (const [mode, expected] of [
    ["all", [200, 401, 403, 429, 503, null]],
    ["problems", [401, 403, 429, 503, null]],
    ["off", []],
  ]) {
    const lines = [];
    const audit = createRequestAudit(mode, (line) => lines.push(line));
    for (const status of [200, 401, 403, 429, 503, null]) {
      audit(requestId, status, status === 401 ? "rejected" : "accepted");
    }
    const events = lines.map((line) => JSON.parse(line));
    assert.deepEqual(
      events.map(({ status }) => status),
      expected,
    );
    for (const event of events) {
      assert.deepEqual(Object.keys(event), [
        "event",
        "time",
        "request_id",
        "status",
        "authentication",
      ]);
      assert.equal(event.event, "sharepoint_http");
      assert.equal(event.request_id, requestId);
      assert.equal(
        event.authentication,
        event.status === 401 ? "rejected" : "accepted",
      );
      assert.equal(new Date(event.time).toISOString(), event.time);
    }
  }
  assert.throws(
    () => createRequestAudit("verbose", () => {}),
    /Invalid AUDIT_MODE/,
  );
  const lines = [];
  createAudit("all", (line) => lines.push(line))("fetch", "success", requestId);
  assert.equal(JSON.parse(lines[0]).request_id, requestId);
});
