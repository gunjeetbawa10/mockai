import { randomUUID } from "node:crypto";
import type { MockResource } from "./types.js";

export class ResourceStore {
  private items = new Map<string, Record<string, unknown>>();

  constructor(private resource: MockResource) {
    for (const item of resource.seedItems) {
      const id = String(item[resource.idField] ?? randomUUID());
      this.items.set(id, { ...item, [resource.idField]: id });
    }
  }

  list(page = 1, limit = 20): {
    data: Record<string, unknown>[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  } {
    const all = [...this.items.values()];
    const safeLimit = Math.max(1, Math.min(limit, 100));
    const safePage = Math.max(1, page);
    const start = (safePage - 1) * safeLimit;
    const data = all.slice(start, start + safeLimit);

    return {
      data,
      meta: {
        page: safePage,
        limit: safeLimit,
        total: all.length,
        totalPages: Math.max(1, Math.ceil(all.length / safeLimit)),
      },
    };
  }

  get(id: string): Record<string, unknown> | undefined {
    return this.items.get(id);
  }

  create(body: Record<string, unknown>): Record<string, unknown> {
    const id = String(body[this.resource.idField] ?? randomUUID());
    const item = {
      ...body,
      [this.resource.idField]: id,
      createdAt: body.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.items.set(id, item);
    return item;
  }

  replace(id: string, body: Record<string, unknown>): Record<string, unknown> | null {
    if (!this.items.has(id)) {
      return null;
    }

    const item = {
      ...body,
      [this.resource.idField]: id,
      updatedAt: new Date().toISOString(),
    };
    this.items.set(id, item);
    return item;
  }

  patch(id: string, body: Record<string, unknown>): Record<string, unknown> | null {
    const existing = this.items.get(id);
    if (!existing) {
      return null;
    }

    const item = {
      ...existing,
      ...body,
      [this.resource.idField]: id,
      updatedAt: new Date().toISOString(),
    };
    this.items.set(id, item);
    return item;
  }

  delete(id: string): boolean {
    return this.items.delete(id);
  }

  count(): number {
    return this.items.size;
  }

  getResource(): MockResource {
    return this.resource;
  }

  getSeedSnapshot(): Record<string, unknown>[] {
    return [...this.items.values()];
  }
}

export class MockStore {
  private stores = new Map<string, ResourceStore>();

  loadResources(resources: MockResource[]): void {
    this.stores.clear();

    for (const resource of resources) {
      this.stores.set(resource.basePath, new ResourceStore(resource));
    }
  }

  getStore(basePath: string): ResourceStore | undefined {
    return this.stores.get(basePath);
  }

  getAllResources(): MockResource[] {
    return [...this.stores.values()].map((store) => store.getResource());
  }

  addResource(resource: MockResource): void {
    this.stores.set(resource.basePath, new ResourceStore(resource));
  }

  getActiveBasePaths(): string[] {
    return [...this.stores.keys()].sort();
  }

  exportSeedData(): MockResource[] {
    return this.getAllResources().map((resource) => {
      const store = this.stores.get(resource.basePath);
      return {
        ...resource,
        seedItems: store?.getSeedSnapshot() ?? resource.seedItems,
      };
    });
  }
}
