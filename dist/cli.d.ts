import { type ServerOptions } from "./types.js";
export interface ParsedCli {
    command: "start" | "mcp" | "default";
    options: ServerOptions;
    help: boolean;
}
declare function printHelp(): void;
export declare function parseCli(argv: string[], apiKey: string): ParsedCli;
export { printHelp };
//# sourceMappingURL=cli.d.ts.map