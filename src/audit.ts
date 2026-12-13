import type { PluginName } from "./plugin-catalog.js";

export type Tool =
  | PluginName
  | "list_resource_roots"
  | "list_files"
  | "search_files"
  | "get_metadata"
  | "read_file"
  | "search"
  | "fetch";

export type Outcome = "success" | "partial" | "rejected";
export type Audit = (
  tool: Tool,
  outcome: Outcome,
  requestId?: string,
) => void;
export type RequestAudit = (requestId: string, status: number | null) => void;

export function createAudit(
  mode: string,
  write: (line: string) => void,
): Audit {
  if (mode !== "off" && mode !== "all" && mode !== "problems")
    throw new Error("Invalid AUDIT_MODE.");
  return (tool: Tool, outcome: Outcome, requestId?: string): void => {
    if (mode === "off" || (mode === "problems" && outcome === "success"))
      return;
    write(
      JSON.stringify({
        event: "sharepoint_tool",
        time: new Date().toISOString(),
        tool,
        outcome,
        ...(requestId === undefined ? {} : { request_id: requestId }),
      }),
    );
  };
}

export function createRequestAudit(
  mode: string,
  write: (line: string) => void,
): RequestAudit {
  if (mode !== "off" && mode !== "all" && mode !== "problems")
    throw new Error("Invalid AUDIT_MODE.");
  return (requestId, status): void => {
    if (
      mode === "off" ||
      (mode === "problems" && status !== null && status < 400)
    )
      return;
    write(
      JSON.stringify({
        event: "sharepoint_http",
        time: new Date().toISOString(),
        request_id: requestId,
        status,
      }),
    );
  };
}
