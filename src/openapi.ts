import { readFile } from "node:fs/promises";
import { parse as parseYaml } from "yaml";
import type { JsonSchema, MockResource, RouteInfo } from "./types.js";

interface OpenApiDocument {
  openapi?: string;
  info?: { title?: string; version?: string; description?: string };
  paths?: Record<string, Record<string, OpenApiOperation>>;
  components?: { schemas?: Record<string, JsonSchema> };
}

interface OpenApiOperation {
  summary?: string;
  requestBody?: {
    content?: Record<string, { schema?: JsonSchema | { $ref?: string } }>;
  };
  responses?: Record<
    string,
    { content?: Record<string, { schema?: JsonSchema | { $ref?: string } }> }
  >;
}

function resolveRef(doc: OpenApiDocument, schema: JsonSchema | { $ref?: string }): JsonSchema {
  if ("$ref" in schema && typeof schema.$ref === "string") {
    const name = schema.$ref.split("/").pop();
    return doc.components?.schemas?.[name ?? ""] ?? { type: "object" };
  }

  return schema as JsonSchema;
}

function extractCollectionPath(path: string): string {
  const segments = path.split("/").filter(Boolean);
  const filtered = segments.filter((segment) => !segment.startsWith("{"));
  return `/${filtered.join("/")}`;
}

function isCollectionPath(path: string): boolean {
  return !path.includes("{");
}

function isItemPath(path: string): boolean {
  return path.includes("{");
}

export async function importOpenApiSpec(filePath: string): Promise<{
  title: string;
  description: string;
  resources: MockResource[];
}> {
  const raw = await readFile(filePath, "utf8");
  const doc = (filePath.endsWith(".yaml") || filePath.endsWith(".yml")
    ? parseYaml(raw)
    : JSON.parse(raw)) as OpenApiDocument;

  if (!doc.paths) {
    throw new Error("OpenAPI file does not contain paths.");
  }

  const resourceMap = new Map<string, MockResource>();

  for (const [path, methods] of Object.entries(doc.paths)) {
    const collectionPath = isCollectionPath(path)
      ? path.replace(/\/+$/, "")
      : extractCollectionPath(path);

    if (!resourceMap.has(collectionPath)) {
      const name = collectionPath.split("/").filter(Boolean).pop() ?? "resource";
      resourceMap.set(collectionPath, {
        name,
        basePath: collectionPath,
        idField: inferIdField(path, methods),
        schema: inferSchema(doc, methods, path),
        seedItems: [],
      });
      continue;
    }

    const existing = resourceMap.get(collectionPath)!;
    existing.schema = mergeSchemas(existing.schema, inferSchema(doc, methods, path));
  }

  return {
    title: doc.info?.title ?? "Imported API",
    description:
      doc.info?.description ??
      `Imported from OpenAPI spec (${doc.info?.title ?? "unknown"})`,
    resources: [...resourceMap.values()],
  };
}

function inferIdField(path: string, methods: Record<string, OpenApiOperation>): string {
  const paramMatch = path.match(/\{([^}]+)\}/);
  if (paramMatch?.[1]) {
    return paramMatch[1] === "id" ? "id" : paramMatch[1];
  }

  for (const operation of Object.values(methods)) {
    const schema = operation.responses?.["200"]?.content?.["application/json"]?.schema;
    if (schema && "properties" in schema && schema.properties?.id) {
      return "id";
    }
  }

  return "id";
}

function inferSchema(
  doc: OpenApiDocument,
  methods: Record<string, OpenApiOperation>,
  path: string
): JsonSchema {
  for (const operation of Object.values(methods)) {
    const requestSchema =
      operation.requestBody?.content?.["application/json"]?.schema;
    if (requestSchema) {
      return resolveRef(doc, requestSchema);
    }

    for (const response of Object.values(operation.responses ?? {})) {
      const responseSchema = response.content?.["application/json"]?.schema;
      if (responseSchema) {
        const resolved = resolveRef(doc, responseSchema);
        if (resolved.type === "array" && resolved.items) {
          return resolved.items as JsonSchema;
        }
        return resolved;
      }
    }
  }

  const name = path.split("/").filter(Boolean).pop()?.replace(/[{}]/g, "") ?? "item";
  return {
    type: "object",
    required: ["id"],
    properties: {
      id: { type: "string" },
      [name]: { type: "string" },
    },
  };
}

function mergeSchemas(base: JsonSchema, next: JsonSchema): JsonSchema {
  return {
    ...base,
    ...next,
    properties: {
      ...(base.properties ?? {}),
      ...(next.properties ?? {}),
    },
    required: [...new Set([...(base.required ?? []), ...(next.required ?? [])])],
  };
}

export function buildRouteInfo(resources: MockResource[]): RouteInfo[] {
  const routes: RouteInfo[] = [];

  for (const resource of resources) {
    routes.push(
      { method: "GET", path: resource.basePath, resource: resource.name, action: "list" },
      {
        method: "GET",
        path: `${resource.basePath}/:${resource.idField}`,
        resource: resource.name,
        action: "get",
      },
      { method: "POST", path: resource.basePath, resource: resource.name, action: "create" },
      {
        method: "PUT",
        path: `${resource.basePath}/:${resource.idField}`,
        resource: resource.name,
        action: "replace",
      },
      {
        method: "PATCH",
        path: `${resource.basePath}/:${resource.idField}`,
        resource: resource.name,
        action: "patch",
      },
      {
        method: "DELETE",
        path: `${resource.basePath}/:${resource.idField}`,
        resource: resource.name,
        action: "delete",
      }
    );
  }

  return routes;
}

export function generateOpenApiSpec(
  resources: MockResource[],
  meta: { title: string; description: string; baseUrl: string }
): Record<string, unknown> {
  const paths: Record<string, unknown> = {};

  for (const resource of resources) {
    const itemPath = `${resource.basePath}/{${resource.idField}}`;

    paths[resource.basePath] = {
      get: {
        summary: `List ${resource.name}`,
        parameters: [
          { name: "page", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
        ],
        responses: {
          "200": {
            description: "Paginated list",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    data: { type: "array", items: resource.schema },
                    meta: { type: "object" },
                  },
                },
              },
            },
          },
        },
      },
      post: {
        summary: `Create ${resource.name}`,
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: resource.schema },
          },
        },
        responses: {
          "201": {
            description: "Created resource",
            content: {
              "application/json": { schema: resource.schema },
            },
          },
          "422": { description: "Validation error" },
        },
      },
    };

    paths[itemPath] = {
      get: {
        summary: `Get ${resource.name} by id`,
        parameters: [
          {
            name: resource.idField,
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "Resource found",
            content: {
              "application/json": { schema: resource.schema },
            },
          },
          "404": { description: "Not found" },
        },
      },
      put: {
        summary: `Replace ${resource.name}`,
        parameters: [
          {
            name: resource.idField,
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: resource.schema },
          },
        },
        responses: {
          "200": { description: "Updated resource" },
          "404": { description: "Not found" },
          "422": { description: "Validation error" },
        },
      },
      patch: {
        summary: `Patch ${resource.name}`,
        parameters: [
          {
            name: resource.idField,
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { type: "object", additionalProperties: true },
            },
          },
        },
        responses: {
          "200": { description: "Patched resource" },
          "404": { description: "Not found" },
        },
      },
      delete: {
        summary: `Delete ${resource.name}`,
        parameters: [
          {
            name: resource.idField,
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "204": { description: "Deleted" },
          "404": { description: "Not found" },
        },
      },
    };
  }

  return {
    openapi: "3.1.0",
    info: {
      title: meta.title,
      version: "1.0.0",
      description: meta.description,
    },
    servers: [{ url: meta.baseUrl }],
    paths,
  };
}

export function isItemRoute(path: string, basePath: string): boolean {
  const prefix = `${basePath}/`;
  if (!path.startsWith(prefix)) {
    return false;
  }

  const remainder = path.slice(prefix.length);
  return remainder.length > 0 && !remainder.includes("/");
}

export function extractItemId(
  path: string,
  basePath: string
): string | null {
  if (!isItemRoute(path, basePath)) {
    return null;
  }

  return path.slice(basePath.length + 1);
}

export { isCollectionPath, isItemPath };
