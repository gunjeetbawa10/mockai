import pc from "picocolors";
import { randomUUID } from "node:crypto";
import { MAX_LOG_ENTRIES, type RequestLogEntry } from "./types.js";

const logs: RequestLogEntry[] = [];

export function logRequest(entry: Omit<RequestLogEntry, "id" | "timestamp">): RequestLogEntry {
  const record: RequestLogEntry = {
    id: randomUUID(),
    timestamp: new Date().toISOString(),
    ...entry,
  };

  logs.unshift(record);

  if (logs.length > MAX_LOG_ENTRIES) {
    logs.length = MAX_LOG_ENTRIES;
  }

  const statusColor =
    entry.status >= 500
      ? pc.red
      : entry.status >= 400
        ? pc.yellow
        : pc.green;

  console.log(
    pc.dim(record.timestamp),
    pc.bold(entry.method),
    entry.path,
    statusColor(String(entry.status)),
    pc.dim(`${entry.durationMs}ms`)
  );

  return record;
}

export function getRequestLogs(limit = 50): RequestLogEntry[] {
  return logs.slice(0, limit);
}

export function clearRequestLogs(): void {
  logs.length = 0;
}
