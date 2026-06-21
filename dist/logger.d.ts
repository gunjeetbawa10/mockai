import { type RequestLogEntry } from "./types.js";
export declare function logRequest(entry: Omit<RequestLogEntry, "id" | "timestamp">): RequestLogEntry;
export declare function getRequestLogs(limit?: number): RequestLogEntry[];
export declare function clearRequestLogs(): void;
//# sourceMappingURL=logger.d.ts.map