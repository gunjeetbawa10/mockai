import express, { type Express, type Request, type Response } from "express";
import boxen from "boxen";
import pc from "picocolors";
import prompts from "prompts";
import { generateMockData, type GenerateMockDataResult } from "./ai.js";

const PORT = 3000;
const HOST = "localhost";

export interface MockRoute {
  route: string;
  data: unknown;
}

export interface PromptAnswers {
  route: string;
  description: string;
}

function normalizeRoute(rawRoute: string): string {
  const trimmed = rawRoute.trim();

  if (!trimmed) {
    throw new Error("Route cannot be empty.");
  }

  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;

  return withLeadingSlash.replace(/\/+$/, "") || "/";
}

export async function promptForMockConfig(): Promise<PromptAnswers> {
  const answers = await prompts([
    {
      type: "text",
      name: "route",
      message: "What endpoint route do you want to mock? (e.g., /api/v1/products)",
      initial: "/api/v1/products",
      validate: (value: string) =>
        value.trim().length > 0 || "Please enter a route.",
    },
    {
      type: "text",
      name: "description",
      message:
        "Describe the data structure you want (e.g., A list of 10 e-commerce items with ids, realistic titles, prices, stock statuses, and high-res Unsplash images)",
      validate: (value: string) =>
        value.trim().length > 10 ||
        "Please provide a more detailed data description.",
    },
  ]);

  if (!answers.route || !answers.description) {
    throw new Error("Setup cancelled.");
  }

  return {
    route: normalizeRoute(answers.route),
    description: answers.description.trim(),
  };
}

function renderStartupBanner(route: string): void {
  const endpoint = `http://${HOST}:${PORT}${route}`;

  const message = [
    pc.bold(pc.green("🚀 Mock API is Live!")),
    "",
    `${pc.cyan("📍 Local Endpoint:")} ${pc.underline(pc.white(endpoint))}`,
    `${pc.yellow("💡 Tip:")} Keep this terminal open to query the mock API.`,
  ].join("\n");

  console.log(
    boxen(message, {
      padding: 1,
      margin: 1,
      borderStyle: "round",
      borderColor: "green",
      title: pc.bold(" mockai "),
      titleAlignment: "center",
    })
  );
}

function createMockServer(routes: MockRoute[]): Express {
  const app = express();
  const routeMap = new Map<string, unknown>(
    routes.map(({ route, data }) => [route, data])
  );

  app.use(express.json());

  for (const [route, data] of routeMap) {
    const handler = (_req: Request, res: Response) => {
      res.json(data);
    };

    app.get(route, handler);
    app.post(route, handler);
    app.put(route, handler);
    app.patch(route, handler);
    app.delete(route, handler);
  }

  app.use((_req: Request, res: Response) => {
    const activeRoutes = [...routeMap.keys()];

    res.status(404).json({
      error: "Route not found",
      message:
        activeRoutes.length === 1
          ? `This mock server only serves ${activeRoutes[0]}.`
          : "This mock server only serves the routes listed in activeRoutes.",
      activeRoutes,
      hint: `Try GET http://${HOST}:${PORT}${activeRoutes[0] ?? ""}`,
    });
  });

  return app;
}

export async function startMockServer(apiKey: string): Promise<void> {
  console.log(pc.dim("\nWelcome to mockai — let's spin up your mock API.\n"));

  const { route, description } = await promptForMockConfig();

  console.log(pc.dim("\nGenerating mock data with Gemini...\n"));

  const generated: GenerateMockDataResult = await generateMockData({
    route,
    description,
    apiKey,
  });

  const app = createMockServer([
    { route: generated.route, data: generated.data },
  ]);

  app.listen(PORT, HOST, () => {
    renderStartupBanner(generated.route);
  });
}
