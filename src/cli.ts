import { parseArgs } from "node:util";
import {
  DEFAULT_DASHBOARD_PORT,
  DEFAULT_PORT,
  DEFAULT_PROJECT_FILE,
  type ServerOptions,
} from "./types.js";

export interface ParsedCli {
  command: "start" | "mcp" | "default";
  options: ServerOptions;
  help: boolean;
}

function printHelp(): void {
  console.log(`
mockai — AI powered local mock API server

Usage:
  mockai [options]                 Interactive setup (default)
  mockai start [options]           Load .mockai.json and start
  mockai mcp                       Start MCP server for AI editors

Options:
  --from <file>                    Import OpenAPI YAML or JSON spec
  --description <text>             Skip prompts and generate from description
  --seed <number>                  Reproducible faker seed
  --latency <ms>                   Artificial response delay
  --chaos <0-1>                    Random 500 error rate
  --port <number>                  API port (default: 3000)
  --dashboard-port <number>        Dashboard port (default: 3001)
  --project <file>                 Project file path (default: .mockai.json)
  --no-dashboard                   Disable web dashboard
  --no-repl                        Disable interactive REPL
  --no-validate                    Disable request body validation
  --help                           Show this help
`);
}

export function parseCli(argv: string[], apiKey: string): ParsedCli {
  const { values, positionals } = parseArgs({
    args: argv.slice(2),
    options: {
      from: { type: "string" },
      description: { type: "string" },
      seed: { type: "string" },
      latency: { type: "string" },
      chaos: { type: "string" },
      port: { type: "string" },
      "dashboard-port": { type: "string" },
      project: { type: "string" },
      "no-dashboard": { type: "boolean", default: false },
      "no-repl": { type: "boolean", default: false },
      "no-validate": { type: "boolean", default: false },
      help: { type: "boolean", default: false },
    },
    allowPositionals: true,
  });

  if (values.help) {
    return {
      command: "default",
      help: true,
      options: buildOptions(values, apiKey),
    };
  }

  const command = positionals[0] === "start"
    ? "start"
    : positionals[0] === "mcp"
      ? "mcp"
      : "default";

  const options = buildOptions(values, apiKey);

  if (command === "start") {
    options.loadProject = true;
  }

  return { command, help: false, options };
}

function buildOptions(
  values: Record<string, string | boolean | undefined>,
  apiKey: string
): ServerOptions {
  const seed = values.seed ? Number(values.seed) : undefined;
  const latencyMs = values.latency ? Number(values.latency) : undefined;
  const chaosRate = values.chaos ? Number(values.chaos) : undefined;

  return {
    apiKey,
    port: values.port ? Number(values.port) : DEFAULT_PORT,
    dashboardPort: values["dashboard-port"]
      ? Number(values["dashboard-port"])
      : DEFAULT_DASHBOARD_PORT,
    enableDashboard: values["no-dashboard"] !== true,
    enableRepl: values["no-repl"] !== true,
    seed: Number.isFinite(seed) ? seed : undefined,
    latencyMs: Number.isFinite(latencyMs) ? latencyMs : undefined,
    chaosRate: Number.isFinite(chaosRate) ? chaosRate : undefined,
    validateRequests: values["no-validate"] !== true,
    projectFile:
      typeof values.project === "string" ? values.project : DEFAULT_PROJECT_FILE,
    fromOpenApi: typeof values.from === "string" ? values.from : undefined,
    description:
      typeof values.description === "string" ? values.description : undefined,
    loadProject: false,
  };
}

export { printHelp };
