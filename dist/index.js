#!/usr/bin/env node
import "dotenv/config";
import boxen from "boxen";
import pc from "picocolors";
import { parseCli, printHelp } from "./cli.js";
import { startMockServer } from "./server.js";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GOOGLE_AI_STUDIO_URL = "https://aistudio.google.com/apikey";
function exitWithMissingApiKey() {
    const message = [
        pc.bold(pc.red("Missing GEMINI_API_KEY")),
        "",
        "mockai needs a Gemini API key to generate mock data.",
        "",
        `${pc.cyan("1.")} Get a free key from Google AI Studio:`,
        pc.underline(pc.white(GOOGLE_AI_STUDIO_URL)),
        "",
        `${pc.cyan("2.")} Add it to your .env file:`,
        pc.dim("   GEMINI_API_KEY=your_api_key_here"),
        "",
        `${pc.cyan("3.")} Run mockai again:`,
        pc.dim("   npm run dev"),
    ].join("\n");
    console.error(boxen(message, {
        padding: 1,
        margin: 1,
        borderStyle: "round",
        borderColor: "red",
        title: pc.bold(" setup required "),
        titleAlignment: "center",
    }));
    process.exit(1);
}
async function main() {
    const parsed = parseCli(process.argv, GEMINI_API_KEY?.trim() ?? "");
    if (parsed.help) {
        printHelp();
        return;
    }
    if (parsed.command === "mcp") {
        const { startMcpServer } = await import("./mcp-server.js");
        await startMcpServer();
        return;
    }
    if (!GEMINI_API_KEY?.trim()) {
        exitWithMissingApiKey();
    }
    parsed.options.apiKey = GEMINI_API_KEY.trim();
    try {
        await startMockServer(parsed.options);
    }
    catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        console.error(boxen(pc.red(message), {
            padding: 1,
            margin: 1,
            borderStyle: "round",
            borderColor: "red",
            title: pc.bold(" mockai error "),
            titleAlignment: "center",
        }));
        process.exit(1);
    }
}
main();
//# sourceMappingURL=index.js.map