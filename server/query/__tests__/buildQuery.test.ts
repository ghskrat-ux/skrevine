/** Unit, integration, and RBAC tests for generic tableRegistry, buildQuery, and query/suggest handlers. */
import { PgDialect, integer, pgTable, serial, text } from "drizzle-orm/pg-core";
import { afterEach, describe, expect, it } from "vitest";
import {
  normalizeArabicText,
  canRolePerform,
  type TableRole,
} from "../../../shared/tableRegistry.ts";
import {
  QueryValidationError,
  buildQueryPlan,
  maskHiddenColumns,
} from "../buildQuery.ts";
import { createGenericQueryHandlers } from "../queryHandlers.ts";
import {
  getServerTableDef,
  registerServerTable,
  unregisterServerTable,
} from "../serverTableRegistry.ts";

const dialect = new PgDialect();

function createMockRes() {
  const res: { statusCode: number; payload: any; status: (s: number) => any; json: (b: any) => any } = {
    statusCode: 200,
    payload: null,
    status(s: number) {
      this.statusCode = s;
      return this;
    },
    json(b: any) {
      this.payload = b;
      return this;
    },
  };
  return res;
}

function createFakeDb(dataByTable: Record<string, Record<string, any>[]>) {
  return {
    select(projection?: Record<string, unknown>) {
      return {
        from(table: any) {
          const tableName: string = table?.[Symbol.for("drizzle:Name")] ?? "";
          const source = dataByTable[tableName] ?? [];
          let limitVal = source.length;
          let offsetVal = 0;

          const makeChain = () => {
            const chain: any = {
              where() {
                return chain;
              },
              orderBy() {
                return chain;
              },
              limit(n: number) {
                limitVal = n;
                return chain;
              },
              offset(n: number) {
                offsetVal = n;
                return chain;
              },
              then(resolve: (v: any) => void, reject?: (e: any) => void) {
                const value = projection && "count" in projection
                  ? [{ count: source.length }]
                  : source.slice(offsetVal, offsetVal + limitVal);
                return Promise.resolve(value).then(resolve, reject);
              },
            };
            return chain;
          };
          return makeChain();
        },
      };
    },
  } as any;
}

describe("normalizeArabicText", () => {
  it("normalizes hamzas, ta marbuta, alif maqsura, diacritics, tatweel, and Arabic-Indic/Persian digits", () => {
    expect(normalizeArabicText("أَحْمَدُ")).toBe("احمد");
    expect(normalizeArabicText("إبراهيم آل")).toBe("ابراهيم ال");
    expect(normalizeArabicText("مُؤسَّسَةُ الصِّيانَة")).toBe("موسسه الصيانه");
    expect(normalizeArabicText("بغـــداد")).toBe("بغداد");
    expect(normalizeArabicText("مُصطَفى")).toBe("مصطفي");
    expect(normalizeArabicText("٠٧٧٠-٤٥٦ ۰۱۲")).toBe("0770-456 012");
  });
});

describe("buildQueryPlan — all column types & operators", () => {
  const workOrdersDef = getServerTableDef("work_orders")!;

  it("supports text operators: contains, equals, startsWith with bound parameters", () => {
    for (const op of ["contains", "equals", "startsWith"] as const) {
      const plan = buildQueryPlan(workOrdersDef, {
        filters: [{ column: "title", op, value: "صيانة فرامل" }],
      });
      expect(plan.where).toBeDefined();
      const query = dialect.sqlToQuery(plan.where!);
      expect(query.params.length).toBeGreaterThan(0);
      expect(query.sql).not.toContain("صيانة فرامل");
    }
  });

  it("escapes LIKE wildcards inside user search input", () => {
    const plan = buildQueryPlan(workOrdersDef, { q: "100%_test\\" });
    const query = dialect.sqlToQuery(plan.where!);
    expect(query.params.some((p) => String(p).includes("\\%\\_test\\\\"))).toBe(true);
  });

  it("supports number & currency operators: eq, gte, lte, between", () => {
    for (const col of ["laborHours", "totalCost"]) {
      for (const [op, val] of [
        ["eq", 100],
        ["gte", 10],
        ["lte", 500],
        ["between", [10, 500]],
      ] as const) {
        const plan = buildQueryPlan(workOrdersDef, {
          filters: [{ column: col, op, value: val }],
        });
        expect(plan.where).toBeDefined();
      }
    }
  });

  it("supports date operators: eq, gte, lte, between", () => {
    for (const [op, val] of [
      ["eq", "2026-12-20"],
      ["gte", "2026-12-01"],
      ["lte", "2026-12-31"],
      ["between", ["2026-12-01", "2026-12-31"]],
    ] as const) {
      const plan = buildQueryPlan(workOrdersDef, {
        filters: [{ column: "dueDate", op, value: val }],
      });
      expect(plan.where).toBeDefined();
    }
  });

  it("supports enum & relation operators: in, notIn", () => {
    for (const op of ["in", "notIn"] as const) {
      const enumPlan = buildQueryPlan(workOrdersDef, {
        filters: [{ column: "status", op, value: ["open", "completed"] }],
      });
      expect(enumPlan.where).toBeDefined();

      const relPlan = buildQueryPlan(workOrdersDef, {
        filters: [{ column: "branchId", op, value: [1, "2"] }],
      });
      expect(relPlan.where).toBeDefined();
    }
  });

  it("supports boolean operator: is", () => {
    const planTrue = buildQueryPlan(workOrdersDef, {
      filters: [{ column: "urgent", op: "is", value: true }],
    });
    const planFalse = buildQueryPlan(workOrdersDef, {
      filters: [{ column: "urgent", op: "is", value: "false" }],
    });
    expect(planTrue.where).toBeDefined();
    expect(planFalse.where).toBeDefined();
  });

  it("combines search OR across searchable columns with AND filters, sort, and pagination", () => {
    const plan = buildQueryPlan(workOrdersDef, {
      q: "أحمد",
      filters: [
        { column: "urgent", op: "is", value: true },
        { column: "status", op: "in", value: ["open"] },
      ],
      sort: "-totalCost,orderNo",
      page: 2,
      pageSize: 10,
    });
    expect(plan.normalizedQ).toBe("احمد");
    expect(plan.limit).toBe(10);
    expect(plan.offset).toBe(10);
    expect(plan.sortSpecs).toEqual([
      { column: "totalCost", dir: "desc" },
      { column: "orderNo", dir: "asc" },
    ]);
    const compiled = dialect.sqlToQuery(plan.where!);
    expect(compiled.sql).toContain(" or ");
    expect(compiled.sql).toContain(" and ");
    expect(compiled.params.some((p) => p === "%احمد%")).toBe(true);
  });

  it("rejects unknown columns, non-filterable columns, disallowed operators, and invalid values", () => {
    expect(() =>
      buildQueryPlan(workOrdersDef, { filters: [{ column: "nonexistent", op: "eq", value: 1 }] }),
    ).toThrow(QueryValidationError);

    expect(() =>
      buildQueryPlan(workOrdersDef, { filters: [{ column: "internalNotes", op: "contains", value: "vip" }] }),
    ).toThrow(QueryValidationError);

    expect(() =>
      buildQueryPlan(workOrdersDef, { filters: [{ column: "title", op: "between", value: ["a", "b"] }] }),
    ).toThrow(QueryValidationError);

    expect(() =>
      buildQueryPlan(workOrdersDef, { filters: [{ column: "status", op: "in", value: ["hacked_status"] }] }),
    ).toThrow(QueryValidationError);

    expect(() =>
      buildQueryPlan(workOrdersDef, { filters: [{ column: "dueDate", op: "eq", value: "not-a-date" }] }),
    ).toThrow(QueryValidationError);

    expect(() =>
      buildQueryPlan(workOrdersDef, { filters: [{ column: "totalCost", op: "between", value: [100] }] }),
    ).toThrow(QueryValidationError);

    expect(() =>
      buildQueryPlan(workOrdersDef, { sort: "internalNotes" }),
    ).toThrow(QueryValidationError);

    expect(() =>
      buildQueryPlan(workOrdersDef, { filters: [{ column: "urgent", op: "is", value: "maybe" }] }),
    ).toThrow(QueryValidationError);
  });
});

describe("Integration: dynamic table registration works with zero extra code", () => {
  const dummyTableName = "dummy_parts";

  afterEach(() => {
    unregisterServerTable(dummyTableName);
  });

  it("serves query, suggest, and unified results for a newly registered table definition only", async () => {
    const dummyPgTable = pgTable(dummyTableName, {
      id: serial("id").primaryKey(),
      partCode: text("part_code").notNull(),
      name: text("name").notNull(),
      price: integer("price").notNull(),
    });

    registerServerTable({
      name: dummyTableName,
      label: "قطع غيار تجريبية",
      labelEn: "Dummy Parts",
      primaryKey: "id",
      drizzleTable: dummyPgTable,
      columns: [
        { key: "id", label: "المعرف", labelEn: "ID", type: "number", sortable: true, filterable: true },
        { key: "partCode", label: "الرمز", labelEn: "Code", type: "text", searchable: true, filterable: true, sortable: true },
        { key: "name", label: "الاسم", labelEn: "Name", type: "text", searchable: true, filterable: true, sortable: true },
        { key: "price", label: "السعر", labelEn: "Price", type: "currency", filterable: true, sortable: true },
      ],
      suggest: {
        title: ["name"],
        subtitle: ["partCode"],
        badge: "partCode",
        minChars: 1,
        limit: 5,
      },
      permissions: {
        read: ["admin", "editor"],
        update: ["admin"],
        delete: ["admin"],
      },
    });

    const fakeDb = createFakeDb({
      [dummyTableName]: [
        { id: 1, partCode: "BP-101", name: "بطانات فرامل أمامية", price: 45000 },
        { id: 2, partCode: "OF-202", name: "فلتر زيت محرك", price: 12000 },
      ],
      work_orders: [],
      vehicles: [],
      customers: [],
      branches: [],
    });

    const handlers = createGenericQueryHandlers(
      (res, data, meta, status = 200) => res.status(status).json({ ok: true, data, meta }),
      (res, status, code, message, details) => res.status(status).json({ ok: false, error: { code, message, details } }),
      fakeDb,
    );

    // Query works automatically
    const qRes = createMockRes();
    await handlers.handleQuery(
      {
        params: { table: dummyTableName },
        query: {
          q: "فرامل",
          filters: JSON.stringify([{ column: "price", op: "gte", value: 10000 }]),
          sort: "-price",
          page: "1",
          pageSize: "10",
        },
        effectiveUser: { userId: "u1", name: "Admin", email: "a@b.c", role: "admin", permissions: ["*"], deny: [], scope: {} },
      } as any,
      qRes as any,
    );
    expect(qRes.statusCode).toBe(200);
    expect(qRes.payload.data.rows).toHaveLength(2);
    expect(qRes.payload.data.total).toBe(2);

    // Suggest works automatically
    const sRes = createMockRes();
    await handlers.handleSuggest(
      {
        params: { table: dummyTableName },
        query: { q: "فرامل", limit: "5" },
        effectiveUser: { userId: "u1", name: "Admin", email: "a@b.c", role: "admin", permissions: ["*"], deny: [], scope: {} },
      } as any,
      sRes as any,
    );
    expect(sRes.statusCode).toBe(200);
    expect(sRes.payload.data[0]).toMatchObject({
      table: dummyTableName,
      title: "بطانات فرامل أمامية",
      subtitle: "BP-101",
      badge: "BP-101",
    });

    // Unified mode automatically includes the new table for admin, excludes for readonly
    const uAdmin = createMockRes();
    await handlers.handleQuery(
      {
        params: { table: "unified" },
        query: { q: "" },
        effectiveUser: { userId: "u1", name: "Admin", email: "a@b.c", role: "admin", permissions: ["*"], deny: [], scope: {} },
      } as any,
      uAdmin as any,
    );
    expect(uAdmin.payload.data.groups.some((g: any) => g.table === dummyTableName)).toBe(true);

    // RBAC: readonly is denied direct access to dummy_parts (403) and excluded from unified
    const deniedRes = createMockRes();
    await handlers.handleQuery(
      {
        params: { table: dummyTableName },
        query: {},
        effectiveUser: { userId: "u3", name: "Reader", email: "r@b.c", role: "readonly", permissions: [], deny: [], scope: {} },
      } as any,
      deniedRes as any,
    );
    expect(deniedRes.statusCode).toBe(403);

    const uReadonly = createMockRes();
    await handlers.handleQuery(
      {
        params: { table: "unified" },
        query: {},
        effectiveUser: { userId: "u3", name: "Reader", email: "r@b.c", role: "readonly", permissions: [], deny: [], scope: {} },
      } as any,
      uReadonly as any,
    );
    expect(uReadonly.payload.data.groups.some((g: any) => g.table === dummyTableName)).toBe(false);
  });
});

describe("RBAC permissions across admin, editor, and readonly", () => {
  it("enforces read/update/delete permissions and column masking accurately", () => {
    const workOrders = getServerTableDef("work_orders")!;
    const branches = getServerTableDef("branches")!;

    const matrix: Array<[TableRole, boolean, boolean, boolean]> = [
      ["admin", true, true, true],
      ["editor", true, true, false],
      ["readonly", true, false, false],
    ];
    for (const [role, r, u, d] of matrix) {
      expect(canRolePerform(workOrders, "read", role)).toBe(r);
      expect(canRolePerform(workOrders, "update", role)).toBe(u);
      expect(canRolePerform(workOrders, "delete", role)).toBe(d);
    }

    expect(canRolePerform(branches, "update", "admin")).toBe(true);
    expect(canRolePerform(branches, "update", "editor")).toBe(false);
    expect(canRolePerform(branches, "update", "readonly")).toBe(false);

    const sample = [{ id: 1, title: "Test", totalCost: 50000, internalNotes: "VIP" }];
    expect(maskHiddenColumns(workOrders, sample, "admin")[0]).toEqual(sample[0]);
    expect(maskHiddenColumns(workOrders, sample, "editor")[0]).toEqual(sample[0]);
    const maskedReadonly = maskHiddenColumns(workOrders, sample, "readonly")[0];
    expect(maskedReadonly.totalCost).toBeUndefined();
    expect(maskedReadonly.internalNotes).toBeUndefined();
    expect(maskedReadonly.title).toBe("Test");
  });
});
