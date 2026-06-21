export interface GenerateMockDataInput {
    route: string;
    description: string;
    apiKey: string;
}
export interface GenerateMockDataResult {
    route: string;
    data: unknown;
}
export declare function generateMockData(input: GenerateMockDataInput): Promise<GenerateMockDataResult>;
//# sourceMappingURL=ai.d.ts.map