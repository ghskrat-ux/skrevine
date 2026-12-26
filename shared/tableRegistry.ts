/** Single source of truth for descriptive table metadata, column types, permissions, and Arabic text normalization. */

export type TableRole = "admin" | "editor" | "readonly";

export type TableColumnType =
  | "text"
  | "number"
  | "currency"
  | "date"
  | "boolean"
  | "enum"
  | "relation";

export type TextFilterOp = "contains" | "equals" | "startsWith";
export type RangeFilterOp = "eq" | "gte" | "lte" | "between";
export type SetFilterOp = "in" | "notIn";
export type BooleanFilterOp = "is";

export type FilterOperator = TextFilterOp | RangeFilterOp | SetFilterOp | BooleanFilterOp;

export interface EnumOptionDef {
  value: string;
  label: string;
  labelEn: string;
}

export interface TableColumnRelation {
  table: string;
  labelColumn: string;
}

export interface TableColumnDef {
  key: string;
  label: string;
  labelEn: string;
  type: TableColumnType;
  searchable?: boolean;
  filterable?: boolean;
  sortable?: boolean;
  enumValues?: EnumOptionDef[];
  relation?: TableColumnRelation;
  /** Roles that are NOT allowed to read this column (masked on server). */
  hiddenForRoles?: TableRole[];
  currency?: string;
}

export interface TableSuggestConfig {
  title: string[];
  subtitle?: string[];
  badge?: string;
  minChars?: number;
  limit?: number;
}

export interface TablePermissions {
  read: TableRole[];
  update: TableRole[];
  delete: TableRole[];
}

export interface TableDefinition {
  name: string;
  label: string;
  labelEn: string;
  primaryKey: string;
  columns: TableColumnDef[];
  suggest: TableSuggestConfig;
  permissions: TablePermissions;
}

export interface QueryFilter {
  column: string;
  op: FilterOperator;
  value: unknown;
}

export interface QueryParams {
  q?: string;
  filters?: QueryFilter[];
  sort?: string;
  page?: number;
  pageSize?: number;
}

export interface SuggestItem {
  id: string | number;
  table: string;
  title: string;
  subtitle?: string;
  badge?: string;
  match: string;
}

export interface UnifiedTableGroup {
  table: string;
  label: string;
  labelEn: string;
  rows: Record<string, any>[];
  total: number;
}

export const ALLOWED_OPERATORS_BY_TYPE: Record<TableColumnType, readonly FilterOperator[]> = {
  text: ["contains", "equals", "startsWith"],
  number: ["eq", "gte", "lte", "between"],
  currency: ["eq", "gte", "lte", "between"],
  date: ["eq", "gte", "lte", "between"],
  enum: ["in", "notIn"],
  relation: ["in", "notIn"],
  boolean: ["is"],
};

export const UNIFIED_TABLE_NAME = "unified";

/** Characters normalized on both client and PostgreSQL server side. */
export const ARABIC_TASHKEEL_PATTERN = "[\\u064B-\\u065F\\u0670\\u0640]";
export const ARABIC_TRANSLATE_FROM = "أإآٱؤئىة٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹";
export const ARABIC_TRANSLATE_TO = "ااااوييه01234567890123456789";

const TASHKEEL_REGEX = new RegExp(ARABIC_TASHKEEL_PATTERN, "g");
const CHAR_MAP = new Map<string, string>();
for (let i = 0; i < ARABIC_TRANSLATE_FROM.length; i++) {
  CHAR_MAP.set(ARABIC_TRANSLATE_FROM[i], ARABIC_TRANSLATE_TO[i]);
}

/** Normalizes Arabic hamzas, ta marbuta, alif maqsura, diacritics, tatweel, and Eastern/Persian digits. */
export function normalizeArabicText(input: string): string {
  if (!input) return "";
  const stripped = String(input).replace(TASHKEEL_REGEX, "").toLowerCase();
  let out = "";
  for (const ch of stripped) {
    out += CHAR_MAP.get(ch) ?? ch;
  }
  return out.trim().replace(/\s+/g, " ");
}

export const TABLE_ALIASES: Record<string, string> = {
  workOrders: "work_orders",
  work_orders: "work_orders",
  vehicles: "vehicles",
  customers: "customers",
  branches: "branches",
  records: UNIFIED_TABLE_NAME,
  unified: UNIFIED_TABLE_NAME,
};

export function resolveTableName(raw: string): string {
  return TABLE_ALIASES[raw] ?? raw;
}

export const TABLE_REGISTRY: Record<string, TableDefinition> = {
  work_orders: {
    name: "work_orders",
    label: "أوامر الشغل",
    labelEn: "Work Orders",
    primaryKey: "id",
    columns: [
      { key: "id", label: "المعرف", labelEn: "ID", type: "number", sortable: true, filterable: true },
      { key: "orderNo", label: "رقم الأمر", labelEn: "Order #", type: "text", searchable: true, filterable: true, sortable: true },
      { key: "title", label: "الخدمة", labelEn: "Service", type: "text", searchable: true, filterable: true, sortable: true },
      { key: "notes", label: "الملاحظات", labelEn: "Notes", type: "text", searchable: true, filterable: true },
      {
        key: "status",
        label: "الحالة",
        labelEn: "Status",
        type: "enum",
        filterable: true,
        sortable: true,
        enumValues: [
          { value: "open", label: "مفتوح", labelEn: "Open" },
          { value: "in_progress", label: "قيد التنفيذ", labelEn: "In Progress" },
          { value: "completed", label: "مكتمل", labelEn: "Completed" },
          { value: "cancelled", label: "ملغي", labelEn: "Cancelled" },
        ],
      },
      {
        key: "priority",
        label: "الأولوية",
        labelEn: "Priority",
        type: "enum",
        filterable: true,
        sortable: true,
        enumValues: [
          { value: "low", label: "منخفضة", labelEn: "Low" },
          { value: "normal", label: "عادية", labelEn: "Normal" },
          { value: "high", label: "عاجلة", labelEn: "High" },
        ],
      },
      { key: "urgent", label: "مستعجل", labelEn: "Urgent", type: "boolean", filterable: true, sortable: true },
      { key: "laborHours", label: "ساعات العمل", labelEn: "Labor Hours", type: "number", filterable: true, sortable: true },
      {
        key: "totalCost",
        label: "التكلفة",
        labelEn: "Total Cost",
        type: "currency",
        currency: "IQD",
        filterable: true,
        sortable: true,
        hiddenForRoles: ["readonly"],
      },
      { key: "createdAt", label: "تاريخ الإنشاء", labelEn: "Created At", type: "date", filterable: true, sortable: true },
      { key: "dueDate", label: "تاريخ التسليم", labelEn: "Due Date", type: "date", filterable: true, sortable: true },
      {
        key: "vehicleId",
        label: "المركبة",
        labelEn: "Vehicle",
        type: "relation",
        filterable: true,
        sortable: true,
        relation: { table: "vehicles", labelColumn: "plateNumber" },
      },
      {
        key: "customerId",
        label: "العميل",
        labelEn: "Customer",
        type: "relation",
        filterable: true,
        sortable: true,
        relation: { table: "customers", labelColumn: "name" },
      },
      {
        key: "branchId",
        label: "الفرع",
        labelEn: "Branch",
        type: "relation",
        filterable: true,
        sortable: true,
        relation: { table: "branches", labelColumn: "name" },
      },
      { key: "barcode", label: "الباركود", labelEn: "Barcode", type: "text", searchable: true, filterable: true },
      { key: "assignedTech", label: "الفني المسؤول", labelEn: "Technician", type: "text", searchable: true, filterable: true, sortable: true },
      {
        key: "internalNotes",
        label: "ملاحظات داخلية",
        labelEn: "Internal Notes",
        type: "text",
        filterable: false,
        sortable: false,
        hiddenForRoles: ["readonly"],
      },
    ],
    suggest: {
      title: ["orderNo", "title"],
      subtitle: ["assignedTech", "dueDate"],
      badge: "status",
      minChars: 1,
      limit: 6,
    },
    permissions: {
      read: ["admin", "editor", "readonly"],
      update: ["admin", "editor"],
      delete: ["admin"],
    },
  },

  vehicles: {
    name: "vehicles",
    label: "المركبات",
    labelEn: "Vehicles",
    primaryKey: "id",
    columns: [
      { key: "id", label: "المعرف", labelEn: "ID", type: "number", sortable: true, filterable: true },
      { key: "plateNumber", label: "رقم اللوحة", labelEn: "Plate Number", type: "text", searchable: true, filterable: true, sortable: true },
      { key: "vin", label: "رقم الشاصي (VIN)", labelEn: "VIN", type: "text", searchable: true, filterable: true, sortable: true },
      { key: "make", label: "الشركة", labelEn: "Make", type: "text", searchable: true, filterable: true, sortable: true },
      { key: "model", label: "الموديل", labelEn: "Model", type: "text", searchable: true, filterable: true, sortable: true },
      { key: "year", label: "السنة", labelEn: "Year", type: "number", filterable: true, sortable: true },
      {
        key: "customerId",
        label: "المالك",
        labelEn: "Owner",
        type: "relation",
        filterable: true,
        sortable: true,
        relation: { table: "customers", labelColumn: "name" },
      },
    ],
    suggest: {
      title: ["plateNumber"],
      subtitle: ["make", "model", "year"],
      badge: "vin",
      minChars: 1,
      limit: 6,
    },
    permissions: {
      read: ["admin", "editor", "readonly"],
      update: ["admin", "editor"],
      delete: ["admin"],
    },
  },

  customers: {
    name: "customers",
    label: "العملاء",
    labelEn: "Customers",
    primaryKey: "id",
    columns: [
      { key: "id", label: "المعرف", labelEn: "ID", type: "number", sortable: true, filterable: true },
      { key: "name", label: "الاسم", labelEn: "Name", type: "text", searchable: true, filterable: true, sortable: true },
      { key: "phone", label: "الهاتف", labelEn: "Phone", type: "text", searchable: true, filterable: true },
      { key: "email", label: "البريد", labelEn: "Email", type: "text", searchable: true, filterable: true },
      { key: "city", label: "المدينة", labelEn: "City", type: "text", searchable: true, filterable: true, sortable: true },
      {
        key: "branchId",
        label: "الفرع",
        labelEn: "Branch",
        type: "relation",
        filterable: true,
        sortable: true,
        relation: { table: "branches", labelColumn: "name" },
      },
    ],
    suggest: {
      title: ["name"],
      subtitle: ["phone", "city"],
      badge: "city",
      minChars: 1,
      limit: 6,
    },
    permissions: {
      read: ["admin", "editor", "readonly"],
      update: ["admin", "editor"],
      delete: ["admin"],
    },
  },

  branches: {
    name: "branches",
    label: "الفروع",
    labelEn: "Branches",
    primaryKey: "id",
    columns: [
      { key: "id", label: "المعرف", labelEn: "ID", type: "number", sortable: true, filterable: true },
      { key: "name", label: "اسم الفرع", labelEn: "Branch Name", type: "text", searchable: true, filterable: true, sortable: true },
      { key: "city", label: "المدينة", labelEn: "City", type: "text", searchable: true, filterable: true, sortable: true },
      { key: "phone", label: "الهاتف", labelEn: "Phone", type: "text", searchable: true, filterable: true },
      { key: "email", label: "البريد", labelEn: "Email", type: "text", searchable: true, filterable: true },
    ],
    suggest: {
      title: ["name"],
      subtitle: ["city", "phone"],
      badge: "city",
      minChars: 1,
      limit: 6,
    },
    permissions: {
      read: ["admin", "editor", "readonly"],
      update: ["admin"],
      delete: ["admin"],
    },
  },
};

export const TABLE_NAMES: string[] = Object.keys(TABLE_REGISTRY);

export function getTableDef(name: string): TableDefinition | undefined {
  const canonical = resolveTableName(name);
  return TABLE_REGISTRY[canonical];
}

export function canRolePerform(
  tableDef: TableDefinition,
  action: keyof TablePermissions,
  role: TableRole,
): boolean {
  return tableDef.permissions[action].includes(role);
}

/** Formats a suggestion record purely from TableDefinition.suggest configuration. */
export function formatSuggestion(
  tableDef: TableDefinition,
  row: Record<string, any>,
  q = "",
): SuggestItem {
  const joinFields = (keys?: string[]) =>
    (keys ?? [])
      .map((k) => row[k])
      .filter((v) => v !== undefined && v !== null && String(v).trim() !== "")
      .map(String)
      .join(" — ");

  const title = joinFields(tableDef.suggest.title) || String(row[tableDef.primaryKey] ?? "");
  const subtitle = joinFields(tableDef.suggest.subtitle) || undefined;
  const badgeKey = tableDef.suggest.badge;
  let badge: string | undefined;
  if (badgeKey && row[badgeKey] !== undefined && row[badgeKey] !== null && String(row[badgeKey]) !== "") {
    const rawBadge = String(row[badgeKey]);
    const colDef = tableDef.columns.find((c) => c.key === badgeKey);
    const enumOpt = colDef?.enumValues?.find((o) => o.value === rawBadge);
    badge = enumOpt ? enumOpt.label : rawBadge;
  }

  let match = title;
  const normQ = normalizeArabicText(q);
  if (normQ) {
    const searchableKeys = tableDef.columns
      .filter((c) => c.searchable)
      .map((c) => c.key);
    for (const k of searchableKeys) {
      const val = row[k];
      if (val !== undefined && val !== null && normalizeArabicText(String(val)).includes(normQ)) {
        match = String(val);
        break;
      }
    }
  }

  return {
    id: row[tableDef.primaryKey] as string | number,
    table: tableDef.name,
    title,
    subtitle,
    badge,
    match,
  };
}
