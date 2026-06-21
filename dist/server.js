import { createInterface } from "node:readline";
import { writeFile } from "node:fs/promises";
import express from "express";
import cors from "cors";
import prompts from "prompts";
import pc from "picocolors";
import { generateMockPlan, generateResourceFromPrompt, fillResourcesWithAi } from "./ai.js";
import { createDashboardApp } from "./dashboard.js";
import { enrichResources } from "./faker.js";
import { getRequestLogs, logRequest } from "./logger.js";
import { generateOpenApiSpec, importOpenApiSpec, } from "./openapi.js";
import { generatePostmanCollection } from "./postman.js";
import { loadProject, saveProject } from "./persistence.js";
import { MockStore } from "./store.js";
import { renderReplHelp, renderRouteTree, runStep } from "./terminal.js";
import { formatValidationErrors, validateBody, } from "./validation.js";
export class MockServerRuntime {
    options;
    app;
    apiServer;
    dashboardServer;
    store = new MockStore();
    state;
    constructor(options) {
        this.options = options;
        this.app = express();
        this.state = { description: "", resources: [] };
    }
    async initialize() {
        if (this.state.resources.length > 0) {
            this.store.loadResources(this.state.resources);
            this.registerRoutes();
            return;
        }
        if (this.options.preloadedResources?.length) {
            this.state = {
                description: this.options.description ?? "Test API",
                resources: this.options.preloadedResources,
            };
        }
        else if (this.options.loadProject) {
            await this.loadFromProjectFile();
        }
        else if (this.options.fromOpenApi) {
            await this.loadFromOpenApi(this.options.fromOpenApi);
        }
        else if (this.options.description) {
            await this.loadFromDescription(this.options.description);
        }
        else {
            await this.loadFromInteractivePrompt();
        }
        this.store.loadResources(this.state.resources);
        this.registerRoutes();
    }
    async start() {
        await this.initialize();
        const apiBaseUrl = `http://localhost:${this.options.port}`;
        await new Promise((resolve) => {
            this.apiServer = this.app.listen(this.options.port, "localhost", () => resolve());
        });
        if (this.options.enableDashboard) {
            const dashboardApp = createDashboardApp({
                apiBaseUrl,
                getResources: () => this.store.exportSeedData(),
                getProjectMeta: () => ({
                    description: this.state.description,
                    seed: this.options.seed,
                    latencyMs: this.options.latencyMs,
                    chaosRate: this.options.chaosRate,
                    validateRequests: this.options.validateRequests,
                    resourceCount: this.store.getAllResources().length,
                }),
            });
            const dashboardUrl = `http://localhost:${this.options.dashboardPort}`;
            await new Promise((resolve) => {
                this.dashboardServer = dashboardApp.listen(this.options.dashboardPort, "localhost", () => resolve());
            });
            renderRouteTree(this.store.getAllResources(), apiBaseUrl, dashboardUrl);
        }
        else {
            renderRouteTree(this.store.getAllResources(), apiBaseUrl);
        }
        await saveProject(this.options.projectFile, {
            description: this.state.description,
            resources: this.store.exportSeedData(),
            seed: this.options.seed,
            latencyMs: this.options.latencyMs,
            chaosRate: this.options.chaosRate,
            validateRequests: this.options.validateRequests,
            existing: this.state.project,
        });
        if (this.options.enableRepl) {
            this.startRepl(apiBaseUrl);
        }
    }
    getResources() {
        return this.store.exportSeedData();
    }
    getDescription() {
        return this.state.description;
    }
    async addResource(basePath, description) {
        const resource = await runStep("Generating new resource", () => generateResourceFromPrompt(basePath, description, this.options.apiKey));
        const enriched = enrichResources([resource], this.options.seed)[0];
        this.store.addResource(enriched);
        this.state.resources = this.store.exportSeedData();
        this.reregisterRoutes();
        await saveProject(this.options.projectFile, {
            description: this.state.description,
            resources: this.state.resources,
            seed: this.options.seed,
            latencyMs: this.options.latencyMs,
            chaosRate: this.options.chaosRate,
            validateRequests: this.options.validateRequests,
            existing: this.state.project,
        });
    }
    async shutdown() {
        await Promise.all([
            this.apiServer
                ? new Promise((resolve) => this.apiServer.close(() => resolve()))
                : Promise.resolve(),
            this.dashboardServer
                ? new Promise((resolve) => this.dashboardServer.close(() => resolve()))
                : Promise.resolve(),
        ]);
    }
    async loadFromProjectFile() {
        const project = await runStep("Loading .mockai.json", () => loadProject(this.options.projectFile));
        this.state = {
            description: project.description,
            resources: enrichResources(project.resources, this.options.seed ?? project.seed),
            project,
        };
        this.options.seed ??= project.seed;
        this.options.latencyMs ??= project.latencyMs;
        this.options.chaosRate ??= project.chaosRate;
        this.options.validateRequests =
            project.validateRequests ?? this.options.validateRequests;
    }
    async loadFromOpenApi(filePath) {
        const imported = await runStep("Importing OpenAPI spec", () => importOpenApiSpec(filePath));
        const filled = await runStep("Filling seed data with AI", () => fillResourcesWithAi(imported.resources, this.options.apiKey));
        this.state = {
            description: imported.description,
            resources: enrichResources(filled, this.options.seed),
        };
    }
    async loadFromDescription(description) {
        const plan = await runStep("Designing REST plan with Gemini", () => generateMockPlan(description, this.options.apiKey));
        const enriched = await runStep("Enriching seed data with Faker", async () => enrichResources(plan.resources, this.options.seed));
        this.state = {
            description: plan.description,
            resources: enriched,
        };
    }
    async loadFromInteractivePrompt() {
        console.log(pc.dim("\nWelcome to mockai. Describe the API you want to mock.\n"));
        const answers = await prompts({
            type: "text",
            name: "description",
            message: "Describe your API (resources, fields, sample data, relationships)",
            validate: (value) => value.trim().length > 15 || "Please provide a richer API description.",
        });
        if (!answers.description) {
            throw new Error("Setup cancelled.");
        }
        await this.loadFromDescription(answers.description);
    }
    registerRoutes() {
        this.app = express();
        this.app.use(cors());
        this.app.use(express.json());
        this.app.use(this.middleware.bind(this));
        for (const resource of this.store.getAllResources()) {
            this.registerResourceRoutes(resource);
        }
        this.app.get("/__mockai/routes", (_req, res) => {
            res.json({
                resources: this.store.getAllResources(),
                activeRoutes: this.store.getActiveBasePaths(),
            });
        });
        this.app.use((_req, res) => {
            res.status(404).json({
                error: "Route not found",
                activeRoutes: this.store.getActiveBasePaths(),
                hint: "Visit /__mockai/routes or the dashboard for active endpoints.",
            });
        });
    }
    reregisterRoutes() {
        const previous = this.apiServer;
        this.registerRoutes();
        if (previous) {
            previous.close();
            this.apiServer = this.app.listen(this.options.port, "localhost");
        }
    }
    registerResourceRoutes(resource) {
        const basePath = resource.basePath;
        const idField = resource.idField;
        this.app.get(basePath, (req, res) => {
            const store = this.store.getStore(basePath);
            if (!store) {
                res.status(404).json({ error: "Resource not found" });
                return;
            }
            const page = Number(req.query.page ?? 1);
            const limit = Number(req.query.limit ?? 20);
            res.json(store.list(page, limit));
        });
        this.app.get(`${basePath}/:${idField}`, (req, res) => {
            const store = this.store.getStore(basePath);
            const id = String(req.params[idField]);
            const item = store?.get(id);
            if (!item) {
                res.status(404).json({ error: `${resource.name} not found`, id });
                return;
            }
            res.json(item);
        });
        this.app.post(basePath, (req, res) => {
            const store = this.store.getStore(basePath);
            if (!store) {
                res.status(404).json({ error: "Resource not found" });
                return;
            }
            if (this.options.validateRequests) {
                const validation = validateBody(resource.schema, req.body);
                if (!validation.valid) {
                    res.status(422).json({
                        error: "Validation failed",
                        details: formatValidationErrors(validation.errors ?? []),
                    });
                    return;
                }
            }
            const created = store.create(req.body ?? {});
            res.status(201).json(created);
        });
        this.app.put(`${basePath}/:${idField}`, (req, res) => {
            const store = this.store.getStore(basePath);
            const id = String(req.params[idField]);
            if (this.options.validateRequests) {
                const validation = validateBody(resource.schema, req.body);
                if (!validation.valid) {
                    res.status(422).json({
                        error: "Validation failed",
                        details: formatValidationErrors(validation.errors ?? []),
                    });
                    return;
                }
            }
            const updated = store?.replace(id, req.body ?? {});
            if (!updated) {
                res.status(404).json({ error: `${resource.name} not found`, id });
                return;
            }
            res.json(updated);
        });
        this.app.patch(`${basePath}/:${idField}`, (req, res) => {
            const store = this.store.getStore(basePath);
            const id = String(req.params[idField]);
            const updated = store?.patch(id, req.body ?? {});
            if (!updated) {
                res.status(404).json({ error: `${resource.name} not found`, id });
                return;
            }
            res.json(updated);
        });
        this.app.delete(`${basePath}/:${idField}`, (req, res) => {
            const store = this.store.getStore(basePath);
            const id = String(req.params[idField]);
            const deleted = store?.delete(id);
            if (!deleted) {
                res.status(404).json({ error: `${resource.name} not found`, id });
                return;
            }
            res.status(204).send();
        });
    }
    middleware(req, res, next) {
        const started = Date.now();
        res.on("finish", () => {
            logRequest({
                method: req.method,
                path: req.originalUrl,
                status: res.statusCode,
                durationMs: Date.now() - started,
                query: req.query,
                body: req.method === "GET" || req.method === "DELETE" ? undefined : req.body,
            });
        });
        const apply = () => {
            if (this.options.chaosRate &&
                Math.random() < this.options.chaosRate &&
                req.path !== "/__mockai/routes") {
                res.status(500).json({
                    error: "Simulated server error",
                    message: "chaos mode injected a random 500 response",
                });
                return;
            }
            next();
        };
        if (this.options.latencyMs && this.options.latencyMs > 0) {
            setTimeout(apply, this.options.latencyMs);
            return;
        }
        apply();
    }
    startRepl(apiBaseUrl) {
        const rl = createInterface({
            input: process.stdin,
            output: process.stdout,
            terminal: true,
        });
        console.log(pc.dim('\nREPL ready. Type "help" for commands.\n'));
        const prompt = () => {
            rl.question(pc.cyan("mockai> "), async (input) => {
                const trimmed = input.trim();
                const [command, ...rest] = trimmed.split(/\s+/);
                try {
                    switch (command) {
                        case "help":
                            renderReplHelp();
                            break;
                        case "routes":
                            renderRouteTree(this.store.getAllResources(), apiBaseUrl, this.options.enableDashboard
                                ? `http://localhost:${this.options.dashboardPort}`
                                : undefined);
                            break;
                        case "logs":
                            console.table(getRequestLogs(20));
                            break;
                        case "save":
                            await saveProject(this.options.projectFile, {
                                description: this.state.description,
                                resources: this.store.exportSeedData(),
                                seed: this.options.seed,
                                latencyMs: this.options.latencyMs,
                                chaosRate: this.options.chaosRate,
                                validateRequests: this.options.validateRequests,
                                existing: this.state.project,
                            });
                            console.log(pc.green(`Saved ${this.options.projectFile}`));
                            break;
                        case "export":
                            await this.handleExport(rest[0], apiBaseUrl, rest[1]);
                            break;
                        case "add":
                            await this.handleAdd();
                            break;
                        case "quit":
                        case "exit":
                            rl.close();
                            await this.shutdown();
                            process.exit(0);
                            return;
                        case "":
                            break;
                        default:
                            console.log(pc.yellow(`Unknown command: ${command}`));
                    }
                }
                catch (error) {
                    console.error(pc.red(error instanceof Error ? error.message : String(error)));
                }
                prompt();
            });
        };
        prompt();
    }
    async handleExport(kind, apiBaseUrl, outputPath) {
        const resources = this.store.exportSeedData();
        if (kind === "openapi") {
            const spec = generateOpenApiSpec(resources, {
                title: "mockai API",
                description: this.state.description,
                baseUrl: apiBaseUrl,
            });
            const target = outputPath ?? "openapi.json";
            await writeFile(target, `${JSON.stringify(spec, null, 2)}\n`, "utf8");
            console.log(pc.green(`Wrote ${target}`));
            return;
        }
        if (kind === "postman") {
            const collection = generatePostmanCollection(resources, {
                name: "mockai collection",
                baseUrl: apiBaseUrl,
            });
            const target = outputPath ?? "postman.collection.json";
            await writeFile(target, `${JSON.stringify(collection, null, 2)}\n`, "utf8");
            console.log(pc.green(`Wrote ${target}`));
            return;
        }
        console.log(pc.yellow('Usage: export openapi|postman [file]'));
    }
    async handleAdd() {
        const answers = await prompts([
            {
                type: "text",
                name: "basePath",
                message: "Base path for the new resource",
                initial: "/api/v1/orders",
            },
            {
                type: "text",
                name: "description",
                message: "Describe the resource schema and sample data",
            },
        ]);
        if (!answers.basePath || !answers.description) {
            console.log(pc.yellow("Add cancelled."));
            return;
        }
        await this.addResource(answers.basePath, answers.description);
        console.log(pc.green(`Added resource at ${answers.basePath}`));
    }
}
export async function startMockServer(options) {
    const runtime = new MockServerRuntime(options);
    await runtime.start();
}
//# sourceMappingURL=server.js.map