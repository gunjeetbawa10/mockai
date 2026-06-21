#!/usr/bin/env node
import "dotenv/config";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema, } from "@modelcontextprotocol/sdk/types.js";
import { writeFile } from "node:fs/promises";
import { MockServerRuntime } from "./server.js";
import { generateOpenApiSpec } from "./openapi.js";
import { generatePostmanCollection } from "./postman.js";
import { getRequestLogs } from "./logger.js";
import { DEFAULT_DASHBOARD_PORT, DEFAULT_PORT, DEFAULT_PROJECT_FILE, } from "./types.js";
let activeRuntime = null;
function buildOptions(apiKey, overrides = {}) {
    return {
        apiKey,
        port: DEFAULT_PORT,
        dashboardPort: DEFAULT_DASHBOARD_PORT,
        enableDashboard: true,
        enableRepl: false,
        validateRequests: true,
        projectFile: DEFAULT_PROJECT_FILE,
        loadProject: false,
        ...overrides,
    };
}
async function startMcpServer() {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
        console.error("GEMINI_API_KEY is required for mockai MCP server.");
        process.exit(1);
    }
    const server = new Server({ name: "mockai", version: "2.0.0" }, { capabilities: { tools: {} } });
    server.setRequestHandler(ListToolsRequestSchema, async () => ({
        tools: [
            {
                name: "start_mock_server",
                description: "Start a stateful mock API server from a natural language description.",
                inputSchema: {
                    type: "object",
                    properties: {
                        description: { type: "string" },
                        seed: { type: "number" },
                        latencyMs: { type: "number" },
                        chaosRate: { type: "number" },
                        port: { type: "number" },
                    },
                    required: ["description"],
                },
            },
            {
                name: "start_from_openapi",
                description: "Import an OpenAPI file and start a mock server with AI filled seed data.",
                inputSchema: {
                    type: "object",
                    properties: {
                        filePath: { type: "string" },
                        seed: { type: "number" },
                    },
                    required: ["filePath"],
                },
            },
            {
                name: "list_routes",
                description: "List active mock routes from the running server.",
                inputSchema: { type: "object", properties: {} },
            },
            {
                name: "get_request_logs",
                description: "Return recent HTTP request logs from the mock server.",
                inputSchema: {
                    type: "object",
                    properties: { limit: { type: "number" } },
                },
            },
            {
                name: "export_openapi",
                description: "Export the active mock API as an OpenAPI JSON file.",
                inputSchema: {
                    type: "object",
                    properties: { outputPath: { type: "string" } },
                },
            },
            {
                name: "export_postman",
                description: "Export the active mock API as a Postman collection.",
                inputSchema: {
                    type: "object",
                    properties: { outputPath: { type: "string" } },
                },
            },
            {
                name: "stop_mock_server",
                description: "Stop the running mock server.",
                inputSchema: { type: "object", properties: {} },
            },
        ],
    }));
    server.setRequestHandler(CallToolRequestSchema, async (request) => {
        const { name, arguments: args } = request.params;
        const payload = (args ?? {});
        try {
            switch (name) {
                case "start_mock_server": {
                    if (activeRuntime) {
                        await activeRuntime.shutdown();
                    }
                    const port = typeof payload.port === "number" ? payload.port : DEFAULT_PORT;
                    const runtime = new MockServerRuntime(buildOptions(apiKey, {
                        description: String(payload.description),
                        seed: typeof payload.seed === "number" ? payload.seed : undefined,
                        latencyMs: typeof payload.latencyMs === "number"
                            ? payload.latencyMs
                            : undefined,
                        chaosRate: typeof payload.chaosRate === "number"
                            ? payload.chaosRate
                            : undefined,
                        port,
                    }));
                    await runtime.start();
                    activeRuntime = runtime;
                    return {
                        content: [
                            {
                                type: "text",
                                text: JSON.stringify({
                                    status: "running",
                                    apiBaseUrl: `http://localhost:${port}`,
                                    dashboardUrl: `http://localhost:${DEFAULT_DASHBOARD_PORT}`,
                                    resources: runtime.getResources(),
                                }, null, 2),
                            },
                        ],
                    };
                }
                case "start_from_openapi": {
                    if (activeRuntime) {
                        await activeRuntime.shutdown();
                    }
                    const runtime = new MockServerRuntime(buildOptions(apiKey, {
                        fromOpenApi: String(payload.filePath),
                        seed: typeof payload.seed === "number" ? payload.seed : undefined,
                    }));
                    await runtime.start();
                    activeRuntime = runtime;
                    return {
                        content: [
                            {
                                type: "text",
                                text: JSON.stringify({
                                    status: "running",
                                    resources: runtime.getResources(),
                                }, null, 2),
                            },
                        ],
                    };
                }
                case "list_routes":
                    return {
                        content: [
                            {
                                type: "text",
                                text: JSON.stringify(activeRuntime?.getResources() ?? [], null, 2),
                            },
                        ],
                    };
                case "get_request_logs":
                    return {
                        content: [
                            {
                                type: "text",
                                text: JSON.stringify(getRequestLogs(typeof payload.limit === "number" ? payload.limit : 50), null, 2),
                            },
                        ],
                    };
                case "export_openapi": {
                    if (!activeRuntime) {
                        throw new Error("No mock server is running.");
                    }
                    const outputPath = typeof payload.outputPath === "string"
                        ? payload.outputPath
                        : "openapi.json";
                    const spec = generateOpenApiSpec(activeRuntime.getResources(), {
                        title: "mockai API",
                        description: activeRuntime.getDescription(),
                        baseUrl: `http://localhost:${DEFAULT_PORT}`,
                    });
                    await writeFile(outputPath, `${JSON.stringify(spec, null, 2)}\n`, "utf8");
                    return {
                        content: [{ type: "text", text: `Wrote ${outputPath}` }],
                    };
                }
                case "export_postman": {
                    if (!activeRuntime) {
                        throw new Error("No mock server is running.");
                    }
                    const outputPath = typeof payload.outputPath === "string"
                        ? payload.outputPath
                        : "postman.collection.json";
                    const collection = generatePostmanCollection(activeRuntime.getResources(), {
                        name: "mockai collection",
                        baseUrl: `http://localhost:${DEFAULT_PORT}`,
                    });
                    await writeFile(outputPath, `${JSON.stringify(collection, null, 2)}\n`, "utf8");
                    return {
                        content: [{ type: "text", text: `Wrote ${outputPath}` }],
                    };
                }
                case "stop_mock_server":
                    if (activeRuntime) {
                        await activeRuntime.shutdown();
                        activeRuntime = null;
                    }
                    return {
                        content: [{ type: "text", text: "Mock server stopped." }],
                    };
                default:
                    throw new Error(`Unknown tool: ${name}`);
            }
        }
        catch (error) {
            return {
                content: [
                    {
                        type: "text",
                        text: error instanceof Error ? error.message : String(error),
                    },
                ],
                isError: true,
            };
        }
    });
    const transport = new StdioServerTransport();
    await server.connect(transport);
}
export { startMcpServer };
const entryScript = process.argv[1] ?? "";
const isDirectExecution = entryScript.includes("mcp-server.js") || entryScript.includes("mcp-server.ts");
if (isDirectExecution) {
    startMcpServer().catch((error) => {
        console.error(error);
        process.exit(1);
    });
}
//# sourceMappingURL=mcp-server.js.map