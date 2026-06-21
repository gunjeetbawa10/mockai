import { type Express } from "express";
import type { MockResource } from "./types.js";
interface DashboardContext {
    getResources: () => MockResource[];
    getProjectMeta: () => Record<string, unknown>;
    apiBaseUrl: string;
}
export declare function createDashboardApp(context: DashboardContext): Express;
export {};
//# sourceMappingURL=dashboard.d.ts.map