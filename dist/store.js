import { randomUUID } from "node:crypto";
export class ResourceStore {
    resource;
    items = new Map();
    constructor(resource) {
        this.resource = resource;
        for (const item of resource.seedItems) {
            const id = String(item[resource.idField] ?? randomUUID());
            this.items.set(id, { ...item, [resource.idField]: id });
        }
    }
    list(page = 1, limit = 20) {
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
    get(id) {
        return this.items.get(id);
    }
    create(body) {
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
    replace(id, body) {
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
    patch(id, body) {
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
    delete(id) {
        return this.items.delete(id);
    }
    count() {
        return this.items.size;
    }
    getResource() {
        return this.resource;
    }
    getSeedSnapshot() {
        return [...this.items.values()];
    }
}
export class MockStore {
    stores = new Map();
    loadResources(resources) {
        this.stores.clear();
        for (const resource of resources) {
            this.stores.set(resource.basePath, new ResourceStore(resource));
        }
    }
    getStore(basePath) {
        return this.stores.get(basePath);
    }
    getAllResources() {
        return [...this.stores.values()].map((store) => store.getResource());
    }
    addResource(resource) {
        this.stores.set(resource.basePath, new ResourceStore(resource));
    }
    getActiveBasePaths() {
        return [...this.stores.keys()].sort();
    }
    exportSeedData() {
        return this.getAllResources().map((resource) => {
            const store = this.stores.get(resource.basePath);
            return {
                ...resource,
                seedItems: store?.getSeedSnapshot() ?? resource.seedItems,
            };
        });
    }
}
//# sourceMappingURL=store.js.map