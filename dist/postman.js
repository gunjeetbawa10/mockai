import { buildRouteInfo } from "./openapi.js";
export function generatePostmanCollection(resources, meta) {
    const routes = buildRouteInfo(resources);
    return {
        info: {
            name: meta.name,
            schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
        },
        variable: [
            { key: "baseUrl", value: meta.baseUrl },
        ],
        item: routes.map((route) => ({
            name: `${route.method} ${route.path}`,
            request: {
                method: route.method,
                header: [{ key: "Content-Type", value: "application/json" }],
                url: {
                    raw: `{{baseUrl}}${route.path.replace(/:([^/]+)/g, "sample-$1")}`,
                    host: ["{{baseUrl}}"],
                    path: route.path
                        .split("/")
                        .filter(Boolean)
                        .map((segment) => segment.replace(/^:/, "sample-")),
                },
                body: route.method === "POST" || route.method === "PUT" || route.method === "PATCH"
                    ? {
                        mode: "raw",
                        raw: "{\n  \n}",
                    }
                    : undefined,
            },
        })),
    };
}
//# sourceMappingURL=postman.js.map