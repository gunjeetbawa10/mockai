import "dotenv/config";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import pc from "picocolors";
import { enrichResources } from "../src/faker.js";
import { generateOpenApiSpec, importOpenApiSpec } from "../src/openapi.js";
import { generatePostmanCollection } from "../src/postman.js";
import { loadProject, saveProject } from "../src/persistence.js";
import { MockServerRuntime } from "../src/server.js";
import { ResourceStore } from "../src/store.js";
import type { MockResource } from "../src/types.js";
import { validateBody } from "../src/validation.js";

const testDir = join(process.cwd(), ".smoke-tmp");
let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string): void {
  if (condition) {
    passed += 1;
    console.log(pc.green("PASS"), message);
    return;
  }

  failed += 1;
  console.log(pc.red("FAIL"), message);
}

const sampleResource: MockResource = {
  name: "products",
  basePath: "/api/v1/products",
  idField: "id",
  schema: {
    type: "object",
    required: ["id", "title", "price"],
    properties: {
      id: { type: "string" },
      title: { type: "string" },
      price: { type: "number" },
      stock: { type: "integer" },
    },
  },
  seedItems: [
    { id: "p1", title: "Notebook", price: 12.5, stock: 40 },
    { id: "p2", title: "Pen", price: 2.5, stock: 200 },
  ],
};

async function testStoreCrud(): Promise<void> {
  const store = new ResourceStore(sampleResource);
  const list = store.list(1, 10);
  assert(list.data.length === 2, "Store lists seeded products");

  const created = store.create({ title: "Marker", price: 4.5, stock: 30 });
  assert(typeof created.id === "string", "Store create assigns id");
  assert(store.count() === 3, "Store count increases after create");

  const patched = store.patch(String(created.id), { stock: 25 });
  assert(patched?.stock === 25, "Store patch updates fields");

  const deleted = store.delete(String(created.id));
  assert(deleted === true, "Store delete removes item");
  assert(store.get(String(created.id)) === undefined, "Store get returns undefined after delete");
}

async function testPersistence(): Promise<void> {
  await mkdir(testDir, { recursive: true });
  const filePath = join(testDir, "project.json");

  await saveProject(filePath, {
    description: "Smoke test project",
    resources: [sampleResource],
    seed: 42,
    latencyMs: 100,
    chaosRate: 0.1,
    validateRequests: true,
  });

  const loaded = await loadProject(filePath);
  assert(loaded.resources.length === 1, "Persistence loads resources");
  assert(loaded.seed === 42, "Persistence preserves seed");
}

async function testFakerSeed(): Promise<void> {
  const enrichedA = enrichResources(
    [
      {
        ...sampleResource,
        seedItems: [{ id: "x1", title: "", price: 0, stock: 0 }],
      },
    ],
    99
  );
  const enrichedB = enrichResources(
    [
      {
        ...sampleResource,
        seedItems: [{ id: "x1", title: "", price: 0, stock: 0 }],
      },
    ],
    99
  );

  assert(
    JSON.stringify(enrichedA) === JSON.stringify(enrichedB),
    "Faker seed produces reproducible enrichment"
  );
}

async function testValidation(): Promise<void> {
  const valid = validateBody(sampleResource.schema, {
    id: "p3",
    title: "Eraser",
    price: 1.5,
    stock: 10,
  });
  assert(valid.valid === true, "Validation accepts valid body");

  const invalid = validateBody(sampleResource.schema, {
    id: "p4",
    title: "Missing price",
  });
  assert(invalid.valid === false, "Validation rejects invalid body");
}

async function testOpenApiImportExport(): Promise<void> {
  const fixturePath = join(process.cwd(), "fixtures/openapi.sample.json");
  const imported = await importOpenApiSpec(fixturePath);
  assert(imported.resources.length >= 1, "OpenAPI import creates resources");

  const spec = generateOpenApiSpec(imported.resources, {
    title: "mockai test",
    description: "test",
    baseUrl: "http://localhost:3000",
  });
  assert(typeof spec.paths === "object", "OpenAPI export creates paths");

  const postman = generatePostmanCollection(imported.resources, {
    name: "test",
    baseUrl: "http://localhost:3000",
  });
  assert(Array.isArray(postman.item), "Postman export creates collection items");
}

async function testHttpServer(): Promise<void> {
  const port = 3100 + Math.floor(Math.random() * 200);
  const dashboardPort = port + 1;
  const runtime = new MockServerRuntime({
    apiKey: "test-key",
    port,
    dashboardPort,
    enableDashboard: true,
    enableRepl: false,
    validateRequests: true,
    projectFile: join(testDir, "runtime-project.json"),
    preloadedResources: enrichResources([sampleResource], 7),
    description: "HTTP smoke test",
  });

  await runtime.start();

  const listResponse = await fetch(`http://localhost:${port}/api/v1/products`);
  const listPayload = (await listResponse.json()) as { data: unknown[] };
  assert(listResponse.status === 200, "HTTP list endpoint returns 200");
  assert(Array.isArray(listPayload.data), "HTTP list endpoint returns data array");

  const createResponse = await fetch(`http://localhost:${port}/api/v1/products`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: "p9", title: "Stapler", price: 8.5, stock: 12 }),
  });
  assert(createResponse.status === 201, "HTTP create endpoint returns 201");

  const invalidResponse = await fetch(`http://localhost:${port}/api/v1/products`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: "bad", title: "Missing price" }),
  });
  assert(invalidResponse.status === 422, "HTTP validation returns 422");

  const dashboardResponse = await fetch(`http://localhost:${dashboardPort}/api/logs`);
  assert(dashboardResponse.status === 200, "Dashboard logs endpoint responds");

  const missingResponse = await fetch(`http://localhost:${port}/unknown`);
  assert(missingResponse.status === 404, "Unknown routes return 404");

  await runtime.shutdown();
}

async function testLatencyAndChaos(): Promise<void> {
  const port = 3300 + Math.floor(Math.random() * 200);
  const runtime = new MockServerRuntime({
    apiKey: "test-key",
    port,
    dashboardPort: port + 1,
    enableDashboard: false,
    enableRepl: false,
    validateRequests: false,
    projectFile: join(testDir, "latency-project.json"),
    preloadedResources: [sampleResource],
    description: "Latency smoke test",
    latencyMs: 50,
    chaosRate: 0,
  });

  await runtime.start();
  const started = Date.now();
  await fetch(`http://localhost:${port}/api/v1/products`);
  const elapsed = Date.now() - started;
  assert(elapsed >= 45, "Latency middleware delays responses");
  await runtime.shutdown();
}

async function runLiveAiTest(): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.log(pc.yellow("SKIP"), "Live AI test (GEMINI_API_KEY not set)");
    return;
  }

  const { generateMockPlan } = await import("../src/ai.js");
  const plan = await generateMockPlan(
    "A products API with id, title, price, and stock fields. Include 3 sample products.",
    apiKey
  );
  assert(plan.resources.length >= 1, "Live AI plan returns resources");
  assert(plan.resources[0].seedItems.length >= 1, "Live AI plan includes seed items");
}

async function main(): Promise<void> {
  const live = process.argv.includes("--live");

  console.log(pc.bold("\nmockai smoke tests\n"));
  await mkdir(testDir, { recursive: true });

  await testStoreCrud();
  await testPersistence();
  await testFakerSeed();
  await testValidation();
  await testOpenApiImportExport();
  await testHttpServer();
  await testLatencyAndChaos();

  if (live) {
    await runLiveAiTest();
  }

  await rm(testDir, { recursive: true, force: true });

  console.log("");
  console.log(pc.bold(`Results: ${passed} passed, ${failed} failed`));

  if (failed > 0) {
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
