import type { MockResource, RouteInfo } from "./types.js";
declare function isCollectionPath(path: string): boolean;
declare function isItemPath(path: string): boolean;
export declare function importOpenApiSpec(filePath: string): Promise<{
    title: string;
    description: string;
    resources: MockResource[];
}>;
export declare function buildRouteInfo(resources: MockResource[]): RouteInfo[];
export declare function generateOpenApiSpec(resources: MockResource[], meta: {
    title: string;
    description: string;
    baseUrl: string;
}): Record<string, unknown>;
export declare function isItemRoute(path: string, basePath: string): boolean;
export declare function extractItemId(path: string, basePath: string): string | null;
export { isCollectionPath, isItemPath };
//# sourceMappingURL=openapi.d.ts.map