/** Unit tests for sk/table permissions, feature resolution, query validation, and batch builder. */
import { describe, expect, it } from "vitest";
import {
  skBuildBatch,
  skCan,
  skMapOperatorToContract,
  skResolveFeatures,
  skValidateQuery,
  type SkEffectiveAccess,
  type SkResourceDefinition,
  type SkResponsiveColumn,
} from "../index";

const POSTS_DEFINITION: SkResourceDefinition = {
  resource: "posts",
  primaryKey: "id",
  sensitiveFields: ["internalNotes"],
  limits: {
    maxPerPage: 50,
    defaultPerPage: 10,
    maxSort: 2,
    maxFilterConditions: 5,
    maxQChars: 64,
    maxBatchOps: 100,
  },
  fields: {
    id: { name: "id", type: "int", read: true, write: false, filterable: ["eq", "in"], sortable: true },
    title: { name: "title", type: "string", read: true, write: true, filterable: ["eq", "like"], sortable: true, searchable: true },
    views: { name: "views", type: "int", read: true, write: false, filterable: true, sortable: true },
    internalNotes: { name: "internalNotes", type: "string", read: false, write: false, filterable: false, sortable: false, sensitive: true },
  },
};

const COLUMNS: SkResponsiveColumn[] = [
  { key: "id", header: "ID" },
  { key: "title", header: "Title" },
  { key: "views", header: "Views" },
  { key: "internalNotes", header: "Notes", sensitive: true },
];

describe("skCan", () => {
  it("supports wildcard '*' and resource wildcards while enforcing deny-wins", () => {
    const admin: SkEffectiveAccess = { userId: "1", permissions: ["*"] };
    expect(skCan(admin, "posts.delete")).toBe(true);

    const denyWins: SkEffectiveAccess = {
      userId: "2",
      permissions: ["*", "posts.*"],
      deny: ["posts.delete"],
    };
    expect(skCan(denyWins, "posts.edit")).toBe(true);
    expect(skCan(denyWins, "posts.delete")).toBe(false);
    expect(skCan(null, "posts.list")).toBe(false);
  });
});

describe("skResolveFeatures", () => {
  it("hides unreadable fields and disables unauthorized features with explicit reasons", () => {
    const readonlyAccess: SkEffectiveAccess = {
      userId: "u-ro",
      permissions: ["posts.list", "posts.show"],
      deny: ["posts.create", "posts.edit", "posts.delete", "posts.export"],
    };

    const result = skResolveFeatures({
      requestedFeatures: {
        sorting: true,
        filters: true,
        search: true,
        selection: "multiple",
        rowActions: true,
        create: true,
        export: ["csv"],
        savedViews: false,
      },
      resource: "posts",
      access: readonlyAccess,
      resourceDefinition: POSTS_DEFINITION,
      columns: COLUMNS,
      persistKey: "posts-table",
      isLocalMode: false,
    });

    expect(result.readableFields).toEqual(["id", "title", "views"]);
    expect(result.writableFields).toEqual(["title"]);
    expect(result.features.sorting).toEqual({ enabled: true, reason: "allowed" });
    expect(result.features.search).toEqual({ enabled: true, reason: "allowed" });
    expect(result.features.create).toEqual({ enabled: false, reason: "no_permission" });
    expect(result.features.export).toEqual({ enabled: false, reason: "no_permission" });
    expect(result.features.selection).toEqual({ enabled: false, reason: "no_permission" });
    expect(result.features.bulk).toEqual({ enabled: false, reason: "no_permission" });
    expect(result.features.rowActions).toEqual({ enabled: true, reason: "allowed" });
    expect(result.rowActions).toEqual({ show: true, edit: false, delete: false });
    expect(result.features.savedViews).toEqual({ enabled: false, reason: "not_requested" });
    expect(result.features.persistence).toEqual({ enabled: true, reason: "allowed" });
  });

  it("reports no_capable_fields when no fields support a requested capability", () => {
    const defNoSearch: SkResourceDefinition = {
      resource: "tags",
      fields: {
        id: { name: "id", type: "int", read: true, filterable: false, sortable: false, searchable: false },
      },
    };
    const res = skResolveFeatures({
      requestedFeatures: { sorting: true, filters: true, search: true },
      resource: "tags",
      access: { userId: "1", permissions: ["*"] },
      resourceDefinition: defNoSearch,
      columns: [{ key: "id", header: "ID" }],
      isLocalMode: false,
    });

    expect(res.features.sorting).toEqual({ enabled: false, reason: "no_capable_fields" });
    expect(res.features.filters).toEqual({ enabled: false, reason: "no_capable_fields" });
    expect(res.features.search).toEqual({ enabled: false, reason: "no_capable_fields" });
  });
});

describe("skMapOperatorToContract & skValidateQuery", () => {
  it("maps contains -> like and between -> gte+lte while rejecting unsupported operators", () => {
    expect(skMapOperatorToContract("title", "contains", "refine")).toEqual([
      { field: "title", op: "like", value: "refine" },
    ]);
    expect(skMapOperatorToContract("views", "between", [10, 50])).toEqual([
      { field: "views", op: "gte", value: "10" },
      { field: "views", op: "lte", value: "50" },
    ]);
    expect(() => skMapOperatorToContract("title", "startswith", "ab")).toThrow();
    expect(() => skMapOperatorToContract("title", "endswith", "ab")).toThrow();
    expect(() => skMapOperatorToContract("title", "null", true)).toThrow();
  });

  it("enforces limits, field readability, and allowed operators", () => {
    expect(() =>
      skValidateQuery({
        resourceDefinition: POSTS_DEFINITION,
        perPage: 51,
      })
    ).toThrow(/per_page/);

    expect(() =>
      skValidateQuery({
        resourceDefinition: POSTS_DEFINITION,
        sorters: [
          { field: "id", order: "asc" },
          { field: "title", order: "asc" },
          { field: "views", order: "desc" },
        ],
      })
    ).toThrow(/Maximum 2 sort/);

    expect(() =>
      skValidateQuery({
        resourceDefinition: POSTS_DEFINITION,
        filters: [{ field: "internalNotes", operator: "eq", value: "secret" }],
      })
    ).toThrow(/not readable/);

    expect(() =>
      skValidateQuery({
        resourceDefinition: POSTS_DEFINITION,
        filters: [{ field: "title", operator: "gt", value: "a" }],
      })
    ).toThrow(/not allowed/);

    expect(() =>
      skValidateQuery({
        resourceDefinition: POSTS_DEFINITION,
        perPage: 20,
        q: "guide",
        sorters: [{ field: "views", order: "desc" }],
        filters: [{ field: "title", operator: "contains", value: "sk" }],
      })
    ).not.toThrow();
  });
});

describe("skBuildBatch", () => {
  it("strips non-writable fields, generates UUIDv7 for creates, and chunks at 100 ops", () => {
    const creates = Array.from({ length: 105 }, (_, i) => ({
      title: `Post ${i}`,
      views: 999,
      internalNotes: "forbidden",
    }));

    const chunks = skBuildBatch({
      resource: "posts",
      create: creates,
      delete: ["del-1"],
      resourceDefinition: POSTS_DEFINITION,
    });

    expect(chunks.length).toBe(2);
    expect(chunks[0].body.posts.create?.length).toBe(100);
    expect(chunks[1].body.posts.create?.length).toBe(5);
    expect(chunks[1].body.posts.delete).toEqual(["del-1"]);

    const first = chunks[0].body.posts.create![0] as Record<string, unknown>;
    expect(typeof first.id).toBe("string");
    expect(String(first.id)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(first.title).toBe("Post 0");
    expect(first.views).toBeUndefined();
    expect(first.internalNotes).toBeUndefined();
    expect(chunks[0].autoGeneratedIds.has(String(first.id))).toBe(true);
  });
});
