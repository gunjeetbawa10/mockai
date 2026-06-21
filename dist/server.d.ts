export interface MockRoute {
    route: string;
    data: unknown;
}
export interface PromptAnswers {
    route: string;
    description: string;
}
export declare function promptForMockConfig(): Promise<PromptAnswers>;
export declare function startMockServer(apiKey: string): Promise<void>;
//# sourceMappingURL=server.d.ts.map