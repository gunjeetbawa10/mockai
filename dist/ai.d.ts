import type { JsonSchema, MockPlan, MockResource } from "./types.js";
export interface AiClientOptions {
    apiKey: string;
}
export declare function generateMockPlan(description: string, apiKey: string): Promise<MockPlan>;
export declare function generateResourceFromPrompt(basePath: string, description: string, apiKey: string): Promise<MockResource>;
export declare function fillResourcesWithAi(resources: MockResource[], apiKey: string): Promise<MockResource[]>;
export type { JsonSchema };
//# sourceMappingURL=ai.d.ts.map