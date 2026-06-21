import boxen from "boxen";
import ora from "ora";
import pc from "picocolors";
import type { MockResource } from "./types.js";
import { buildRouteInfo } from "./openapi.js";

export async function runStep<T>(
  label: string,
  task: () => Promise<T>
): Promise<T> {
  const spinner = ora({ text: label, color: "cyan" }).start();

  try {
    const result = await task();
    spinner.succeed(pc.green(label));
    return result;
  } catch (error) {
    spinner.fail(pc.red(label));
    throw error;
  }
}

export function renderRouteTree(
  resources: MockResource[],
  apiBaseUrl: string,
  dashboardUrl?: string
): void {
  const routes = buildRouteInfo(resources);
  const lines = routes.map(
    (route) =>
      `${pc.cyan(route.method.padEnd(6))} ${pc.white(`${apiBaseUrl}${route.path}`)} ${pc.dim(`(${route.action})`)}`
  );

  console.log(
    boxen(
      [
        pc.bold(pc.green("🚀 Mock API is Live!")),
        "",
        `${pc.cyan("📍 API:")} ${pc.underline(pc.white(apiBaseUrl))}`,
        dashboardUrl
          ? `${pc.cyan("📊 Dashboard:")} ${pc.underline(pc.white(dashboardUrl))}`
          : "",
        `${pc.yellow("💡 Tip:")} Keep this terminal open. Type ${pc.bold("help")} in the REPL.`,
        "",
        pc.bold("Routes"),
        ...lines,
      ]
        .filter(Boolean)
        .join("\n"),
      {
        padding: 1,
        margin: 1,
        borderStyle: "round",
        borderColor: "green",
        title: pc.bold(" mockai "),
        titleAlignment: "center",
      }
    )
  );
}

export function renderReplHelp(): void {
  console.log(
    boxen(
      [
        pc.bold("REPL commands"),
        "",
        `${pc.cyan("add")}                 Add a new mock resource`,
        `${pc.cyan("routes")}              Show active routes`,
        `${pc.cyan("logs")}                 Show recent request logs`,
        `${pc.cyan("save")}                 Persist project to .mockai.json`,
        `${pc.cyan("export openapi")}       Write openapi.json`,
        `${pc.cyan("export postman")}       Write postman.collection.json`,
        `${pc.cyan("help")}                 Show this help`,
        `${pc.cyan("quit")}                 Stop the server`,
      ].join("\n"),
      {
        padding: 1,
        borderStyle: "round",
        borderColor: "blue",
      }
    )
  );
}
