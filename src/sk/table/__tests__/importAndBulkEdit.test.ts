/** Unit tests for spreadsheet import and bulk edit logic, permissions, conflicts, and partial batches. */
import { describe, expect, it, vi } from "vitest";
import {
  skAutoMapColumns,
  skBuildBulkPatch,
  skBuildBulkUpdateOps,
  skBuildRejectedRowsCsv,
  skCoerceAndValidateImportRow,
  skExtractImportOps,
  skFindDuplicateMappedHeaders,
  skGetUnmappedRequiredFields,
  skMatchAndClassifyRows,
  skResolveFeatures,
  skResolveWritableFields,
  skRunImportBatches,
  type SkBulkEditFieldDraft,
  type SkEffectiveAccess,
  type SkResourceDefinition,
  type SkResponsiveColumn,
} from "../index";

const POSTS_DEF: SkResourceDefinition = {
  resource: "posts",
  primaryKey: "id",
  sensitiveFields: ["internalNotes"],
  limits: { maxPerPage: 200, defaultPerPage: 25, maxBatchOps: 100 },
  fields: {
    id: { name: "id", type: "int", label: "المعرف", labelEn: "ID", read: true, write: false },
    title: {
      name: "title",
      type: "string",
      label: "العنوان",
      labelEn: "Title",
      read: true,
      write: true,
      required: true,
    },
    status: {
      name: "status",
      type: "string",
      label: "الحالة",
      labelEn: "Status",
      read: true,
      write: true,
      options: [
        { label: "منشور", labelEn: "Published", value: "published" },
        { label: "مسودة", labelEn: "Draft", value: "draft" },
      ],
    },
    views: { name: "views", type: "int", label: "المشاهدات", labelEn: "Views", read: true, write: true },
    featured: { name: "featured", type: "bool", label: "مميز", labelEn: "Featured", read: true, write: true },
    internalNotes: {
      name: "internalNotes",
      type: "string",
      label: "ملاحظات داخلية",
      labelEn: "Internal Notes",
      read: true,
      write: true,
      sensitive: true,
    },
    createdAt: { name: "createdAt", type: "date", label: "التاريخ", labelEn: "Created At", read: true, write: false },
  },
};

const COLS: SkResponsiveColumn<Record<string, unknown>>[] = [
  { key: "id", header: "المعرف" },
  { key: "title", header: "العنوان" },
  { key: "status", header: "الحالة" },
  { key: "views", header: "المشاهدات" },
  { key: "featured", header: "مميز" },
  { key: "internalNotes", header: "ملاحظات داخلية", sensitive: true },
  { key: "createdAt", header: "تاريخ الإنشاء" },
];

describe("skResolveFeatures for import & bulkEdit", () => {
  it("enforces permissions across admin, editor, and readonly", () => {
    const admin: SkEffectiveAccess = { userId: "1", permissions: ["*"] };
    const editor: SkEffectiveAccess = {
      userId: "2",
      permissions: ["posts.list", "posts.create", "posts.edit"],
      deny: ["posts.delete"],
    };
    const readonly: SkEffectiveAccess = {
      userId: "3",
      permissions: ["posts.list", "posts.show"],
      deny: ["posts.create", "posts.edit", "posts.delete"],
    };

    const resAdmin = skResolveFeatures({
      requestedFeatures: { import: true, bulkEdit: true, selection: "multiple" },
      resource: "posts",
      access: admin,
      resourceDefinition: POSTS_DEF,
      columns: COLS,
      isLocalMode: false,
    });
    expect(resAdmin.features.import).toEqual({ enabled: true, reason: "allowed" });
    expect(resAdmin.features.bulkEdit).toEqual({ enabled: true, reason: "allowed" });

    const resEditor = skResolveFeatures({
      requestedFeatures: { import: true, bulkEdit: true, selection: "multiple" },
      resource: "posts",
      access: editor,
      resourceDefinition: POSTS_DEF,
      columns: COLS,
      isLocalMode: false,
    });
    expect(resEditor.features.import).toEqual({ enabled: true, reason: "allowed" });
    expect(resEditor.features.bulkEdit).toEqual({ enabled: true, reason: "allowed" });
    expect(resEditor.features.selection).toEqual({ enabled: true, reason: "allowed" });
    expect(resEditor.features.bulk).toEqual({ enabled: true, reason: "allowed" });

    const resReadonly = skResolveFeatures({
      requestedFeatures: { import: true, bulkEdit: true, selection: "multiple" },
      resource: "posts",
      access: readonly,
      resourceDefinition: POSTS_DEF,
      columns: COLS,
      isLocalMode: false,
    });
    expect(resReadonly.features.import).toEqual({ enabled: false, reason: "no_permission" });
    expect(resReadonly.features.bulkEdit).toEqual({ enabled: false, reason: "no_permission" });
  });

  it("exposes only non-sensitive writable fields", () => {
    const fields = skResolveWritableFields(COLS, POSTS_DEF).map((f) => f.key);
    expect(fields).toEqual(["title", "status", "views", "featured"]);
  });
});

describe("skAutoMapColumns & skCoerceAndValidateImportRow", () => {
  it("auto-maps ignoring case, spaces, and Arabic diacritics and detects duplicates/missing required", () => {
    const fields = skResolveWritableFields(COLS, POSTS_DEF);
    const mapping = skAutoMapColumns(["  العُنوان  ", "STATUS", "views_count", "مميز"], fields);
    expect(mapping.title).toBe("  العُنوان  ");
    expect(mapping.status).toBe("STATUS");
    expect(mapping.views).toBe("views_count");
    expect(mapping.featured).toBe("مميز");

    const dups = skFindDuplicateMappedHeaders({ title: "ColA", status: "ColA" });
    expect(dups).toEqual(["ColA"]);

    const missing = skGetUnmappedRequiredFields({ title: "", status: "STATUS" }, fields);
    expect(missing.map((m) => m.key)).toEqual(["title"]);
  });

  it("coerces Arabic digits, booleans, options, and rejects invalid values", () => {
    const fields = skResolveWritableFields(COLS, POSTS_DEF);
    const mapping = { title: "t", status: "s", views: "v", featured: "f" };

    const valid = skCoerceAndValidateImportRow(
      { t: "مقال أول", s: "منشور", v: "٢٤٥", f: "نعم" },
      mapping,
      fields,
      true
    );
    expect(valid.errors).toEqual([]);
    expect(valid.values).toEqual({
      title: "مقال أول",
      status: "published",
      views: 245,
      featured: true,
    });

    const invalid = skCoerceAndValidateImportRow(
      { t: "مقال", s: "unknown_opt", v: "12.5", f: "maybe" },
      mapping,
      fields,
      true
    );
    expect(invalid.errors.length).toBe(3);
  });
});

describe("skMatchAndClassifyRows", () => {
  it("detects new, update diffs, file duplicates, and multiple server record conflicts", () => {
    const fields = skResolveWritableFields(COLS, POSTS_DEF);
    const mapping = { title: "title", status: "status", views: "views", featured: "featured" };

    const existing = [
      { id: 1, title: "Alpha Post", status: "draft", views: 10, featured: false },
      { id: 2, title: "Ambiguous", status: "draft", views: 5, featured: false },
      { id: 3, title: "ambiguous", status: "published", views: 8, featured: true },
    ];

    const summary = skMatchAndClassifyRows({
      rows: [
        { title: "  alpha   post ", status: "منشور", views: "٥٠", featured: "نعم" },
        { title: "Brand New", status: "مسودة", views: "10", featured: "لا" },
        { title: "Ambiguous", status: "منشور", views: "20", featured: "نعم" },
        { title: "DupInFile", status: "مسودة", views: "1", featured: "لا" },
        { title: "dupInFile", status: "مسودة", views: "2", featured: "لا" },
      ],
      existingRecords: existing,
      mapping,
      writableFields: fields,
      policy: {
        matchKeys: ["title"],
        normalizer: { ignoreCase: true, trimWhitespace: true, normalizeArabicDigits: true },
        onMatch: "update",
        updateScope: "nonEmpty",
        onUnmatched: "create",
      },
      canCreate: true,
      canUpdate: true,
      isAr: true,
    });

    expect(summary.counts).toEqual({
      new: 1,
      update: 1,
      skip: 0,
      error: 0,
      conflict: 3,
    });
    expect(summary.rows[0].status).toBe("update");
    expect(summary.rows[0].matchedId).toBe(1);
    expect(summary.rows[0].diffs.map((d) => d.field)).toEqual([
      "title",
      "status",
      "views",
      "featured",
    ]);
    expect(summary.rows[1].status).toBe("new");
    expect(summary.rows[2].status).toBe("conflict");
    expect(summary.rows[3].status).toBe("conflict");
    expect(summary.rows[4].status).toBe("conflict");

    const csv = skBuildRejectedRowsCsv(summary.rows, ["title", "status", "views", "featured"], true);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Ambiguous");
  });
});

describe("skRunImportBatches", () => {
  it("splits batches at 100 ops, handles partial OpResult, and retries only failed rows", async () => {
    const fields = skResolveWritableFields(COLS, POSTS_DEF);
    const mapping = { title: "title", status: "status", views: "views", featured: "featured" };
    const rows = Array.from({ length: 105 }, (_, idx) => ({
      title: `Post ${idx + 1}`,
      status: "published",
      views: idx,
      featured: false,
    }));

    const summary = skMatchAndClassifyRows({
      rows,
      existingRecords: [],
      mapping,
      writableFields: fields,
      policy: {
        matchKeys: ["title"],
        normalizer: { ignoreCase: true, trimWhitespace: true, normalizeArabicDigits: true },
        onMatch: "skip",
        updateScope: "nonEmpty",
        onUnmatched: "create",
      },
      canCreate: true,
      canUpdate: true,
    });

    const ops = skExtractImportOps(summary.rows);
    expect(ops.length).toBe(105);

    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as {
        posts: { create: Array<Record<string, unknown>> };
      };
      const results = body.posts.create.map((rec) => {
        if (rec.title === "Post 2" && fetchMock.mock.calls.length <= 2) {
          return {
            id: rec.id,
            status: "rejected",
            error: { code: "VALIDATION_ERROR", message: "Simulated row failure" },
          };
        }
        return { id: rec.id, status: "applied", data: rec };
      });
      return new Response(JSON.stringify({ ok: true, data: { posts: results }, meta: {} }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    const result = await skRunImportBatches({
      apiUrl: "/api",
      resource: "posts",
      ops,
      resourceDefinition: POSTS_DEF,
      fetchFn: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.appliedCount).toBe(104);
    expect(result.rejectedCount).toBe(1);
    const failedOps = result.items
      .filter((i) => i.status === "rejected")
      .map((i) => ({ rowNumber: i.rowNumber, op: i.op, id: i.id, payload: i.payload }));
    expect(failedOps.length).toBe(1);

    const retryResult = await skRunImportBatches({
      apiUrl: "/api",
      resource: "posts",
      ops: failedOps,
      resourceDefinition: POSTS_DEF,
      fetchFn: fetchMock,
    });
    expect(retryResult.appliedCount).toBe(1);
    expect(retryResult.rejectedCount).toBe(0);
  });
});

describe("skBuildBulkPatch & skBuildBulkUpdateOps", () => {
  it("includes only enabled writable fields, supports explicit clear, and drops sensitive/read-only fields", () => {
    const fields = skResolveWritableFields(COLS, POSTS_DEF);
    const drafts: Record<string, SkBulkEditFieldDraft> = {
      title: { enabled: false, clear: false, value: "Should Not Apply" },
      status: { enabled: true, clear: false, value: "published" },
      views: { enabled: true, clear: true, value: "999" },
      internalNotes: { enabled: true, clear: false, value: "Secret" },
    };

    const patch = skBuildBulkPatch({
      fieldDrafts: drafts,
      writableFields: fields,
      resourceDefinition: POSTS_DEF,
    });

    expect(patch).toEqual({
      status: "published",
      views: null,
    });

    const ops = skBuildBulkUpdateOps(["1", "2", "15"], patch);
    expect(ops).toEqual([
      { id: "1", status: "published", views: null },
      { id: "2", status: "published", views: null },
      { id: "15", status: "published", views: null },
    ]);
  });
});
