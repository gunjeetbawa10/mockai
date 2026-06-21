import type { MockResource } from "./types.js";
export declare function runStep<T>(label: string, task: () => Promise<T>): Promise<T>;
export declare function renderRouteTree(resources: MockResource[], apiBaseUrl: string, dashboardUrl?: string): void;
export declare function renderReplHelp(): void;
//# sourceMappingURL=terminal.d.ts.map