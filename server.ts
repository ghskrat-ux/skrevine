/** Express server implementing api-contract.yaml v0.8.0 (envelopes, auth/me, resources, cursor pagination, batch). */
import crypto from "crypto";
import express from "express";
import type { Request, Response } from "express";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type DemoRole = "admin" | "editor" | "readonly";

interface Category {
  id: string | number;
  title: string;
  titleEn: string;
}

interface Post {
  id: string | number;
  title: string;
  content: string;
  status: "published" | "draft" | "rejected";
  categoryId: string | number;
  views: number;
  featured: boolean;
  internalNotes?: string;
  createdAt: string;
}

interface EffectiveUser {
  userId: string;
  name: string;
  email: string;
  role: DemoRole;
  permissions: string[];
  deny: string[];
  scope: Record<string, unknown>;
}

const DEMO_USERS: Record<DemoRole, EffectiveUser> = {
  admin: {
    userId: "usr-admin",
    name: "سارة المنصور",
    email: "admin@refine-demo.local",
    role: "admin",
    permissions: ["*"],
    deny: [],
    scope: { orgId: "org-1" },
  },
  editor: {
    userId: "usr-editor",
    name: "خالد المحرر",
    email: "editor@refine-demo.local",
    role: "editor",
    permissions: [
      "posts.list",
      "posts.show",
      "posts.create",
      "posts.edit",
      "posts.export",
      "categories.list",
      "categories.show",
      "categories.create",
    ],
    deny: ["posts.delete"],
    scope: { orgId: "org-1" },
  },
  readonly: {
    userId: "usr-readonly",
    name: "أحمد القارئ",
    email: "readonly@refine-demo.local",
    role: "readonly",
    permissions: ["posts.list", "posts.show", "categories.list", "categories.show"],
    deny: ["posts.create", "posts.edit", "posts.delete", "posts.export"],
    scope: { orgId: "org-1" },
  },
};

const initialCategories: Category[] = [
  { id: 1, title: "أساسيات الإطار", titleEn: "Core Basics" },
  { id: 2, title: "البيانات والربط", titleEn: "Data & API" },
  { id: 3, title: "الأمان والصلاحيات", titleEn: "Auth & Access" },
  { id: 4, title: "الترجمة والإشعارات", titleEn: "i18n & Alerts" },
];

const initialPosts: Post[] = [
  {
    id: 1,
    title: "كيف يعمل مكون Refine الرئيسي؟",
    content: "مكون <Refine /> هو نقطة البداية التي تجمع المزودات (Providers) والموارد (Resources) في مكان واحد.",
    status: "published",
    categoryId: 1,
    views: 245,
    featured: true,
    internalNotes: "تمت المراجعة التحريرية الكاملة",
    createdAt: "2026-12-01",
  },
  {
    id: 2,
    title: "جلب الجداول والصفحات عبر useTable",
    content: "يتولى خطاف useTable إرسال معاملات الترتيب والفلترة والصفحات للسيرفر تلقائياً.",
    status: "published",
    categoryId: 2,
    views: 189,
    featured: true,
    internalNotes: "مرشح للتثبيت في الصفحة الرئيسية",
    createdAt: "2026-12-03",
  },
  {
    id: 3,
    title: "ربط السيرفر باستخدام DataProvider",
    content: "محول البيانات يترجم طلبات Refine إلى طلبات HTTP متوافقة مع العقد البرمجي.",
    status: "published",
    categoryId: 2,
    views: 312,
    featured: false,
    internalNotes: "بانتظار أمثلة إضافية",
    createdAt: "2026-12-05",
  },
  {
    id: 4,
    title: "التحكم في الصلاحيات عبر CanAccess",
    content: "يتيح لك accessControlProvider إخفاء أو إظهار الأزرار والصفحات بناءً على دور المستخدم الحالي.",
    status: "draft",
    categoryId: 3,
    views: 94,
    featured: false,
    internalNotes: "ملاحظة داخلية: يحتاج مراجعة أمنية",
    createdAt: "2026-12-07",
  },
  {
    id: 5,
    title: "إدارة تسجيل الدخول في authProvider",
    content: "تتواصل خطافات useLogin و useLogout و useGetIdentity مع authProvider للتحقق من هوية المستخدم.",
    status: "published",
    categoryId: 3,
    views: 176,
    featured: true,
    internalNotes: "محدّث للإصدار 0.8.0",
    createdAt: "2026-12-09",
  },
  {
    id: 6,
    title: "إظهار التنبيهات الفورية للمستخدم",
    content: "يعرض notificationProvider إشعارات النجاح والخطأ تلقائياً بعد كل عملية إنشاء أو تعديل أو حذف.",
    status: "draft",
    categoryId: 4,
    views: 68,
    featured: false,
    internalNotes: "ملاحظة تحريرية أولية",
    createdAt: "2026-12-10",
  },
  {
    id: 7,
    title: "دعم تعدد اللغات مع i18nProvider",
    content: "يمكنك تبديل لغة التطبيق بالكامل بسهولة باستخدام useTranslate و useSetLocale.",
    status: "published",
    categoryId: 4,
    views: 150,
    featured: true,
    internalNotes: "دعم RTL مفعل",
    createdAt: "2026-12-11",
  },
  {
    id: 8,
    title: "جلب العلاقات بكفاءة عبر useMany",
    content: "بدلاً من إرسال طلب لكل صف، يجمع useMany المعرفات في طلب واحد.",
    status: "rejected",
    categoryId: 2,
    views: 42,
    featured: false,
    internalNotes: "مرفوض لتكرار الفكرة",
    createdAt: "2026-12-12",
  },
];

let categories: Category[] = structuredClone(initialCategories);
let posts: Post[] = structuredClone(initialPosts);
let nextCategoryId = 5;

const tokenStore = new Map<string, { role: DemoRole; name?: string; email?: string }>();
const refreshStore = new Map<string, { role: DemoRole; name?: string; email?: string }>();

function makeReqId(): string {
  return crypto.randomUUID ? crypto.randomUUID() : `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function sendOk(res: Response, data: unknown, meta: Record<string, unknown> = {}, status = 200) {
  res.status(status).json({
    ok: true,
    data,
    meta: { request_id: makeReqId(), ...meta },
  });
}

function sendErr(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: Record<string, unknown>,
  retryAfter?: number
) {
  if (retryAfter && status === 429) {
    res.setHeader("Retry-After", String(retryAfter));
  }
  res.status(status).json({
    ok: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      ...(retryAfter ? { retry_after: retryAfter } : {}),
    },
    meta: { request_id: makeReqId() },
  });
}

function normalizeRole(raw?: string): DemoRole {
  if (raw === "editor") return "editor";
  if (raw === "readonly" || raw === "viewer") return "readonly";
  return "admin";
}

function resolveUserFromReq(req: Request): EffectiveUser | null {
  const auth = req.headers.authorization;
  if (!auth) {
    return DEMO_USERS.admin;
  }
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  if (!token || token === "guest") return null;

  const stored = tokenStore.get(token);
  if (stored) {
    const base = DEMO_USERS[stored.role];
    return {
      ...base,
      name: stored.name || base.name,
      email: stored.email || base.email,
    };
  }

  if (token.startsWith("demo-token-")) {
    const role = normalizeRole(token.replace("demo-token-", ""));
    return DEMO_USERS[role];
  }

  return null;
}

function matchesPermPattern(pattern: string, target: string): boolean {
  if (pattern === "*") return true;
  if (pattern === target) return true;
  if (pattern.endsWith(".*")) return target.startsWith(pattern.slice(0, -1));
  return false;
}

function canUser(user: EffectiveUser | null, perm: string): boolean {
  if (!user) return false;
  if (user.deny.some((p) => matchesPermPattern(p, perm))) return false;
  return user.permissions.some((p) => matchesPermPattern(p, perm));
}

function buildResourceDefinition(resource: string, user: EffectiveUser) {
  const role = user.role;
  const limits = {
    maxPerPage: 200,
    defaultPerPage: 25,
    maxSort: 3,
    maxFilterConditions: 10,
    maxQChars: 100,
    maxBatchOps: 100,
  };

  if (resource === "posts") {
    return {
      resource: "posts",
      primaryKey: "id",
      sensitiveFields: ["internalNotes"],
      limits,
      fields: {
        id: {
          name: "id",
          type: "uuid",
          label: "المعرف",
          labelEn: "ID",
          read: true,
          write: false,
          filterable: ["eq", "ne", "in"],
          sortable: true,
        },
        title: {
          name: "title",
          type: "string",
          label: "العنوان",
          labelEn: "Title",
          read: true,
          write: true,
          required: true,
          filterable: ["eq", "ne", "like"],
          sortable: true,
          searchable: true,
        },
        content: {
          name: "content",
          type: "string",
          label: "المحتوى",
          labelEn: "Content",
          read: true,
          write: true,
          filterable: ["like"],
          sortable: false,
          searchable: true,
        },
        categoryId: {
          name: "categoryId",
          type: "int",
          label: "التصنيف",
          labelEn: "Category",
          read: true,
          write: true,
          filterable: ["eq", "ne", "in"],
          sortable: true,
          options: categories.map((c) => ({
            label: c.title,
            labelEn: c.titleEn,
            value: String(c.id),
          })),
        },
        status: {
          name: "status",
          type: "string",
          label: "الحالة",
          labelEn: "Status",
          read: true,
          write: true,
          filterable: ["eq", "ne", "in"],
          sortable: true,
          options: [
            { label: "منشور", labelEn: "Published", value: "published" },
            { label: "مسودة", labelEn: "Draft", value: "draft" },
            { label: "مرفوض", labelEn: "Rejected", value: "rejected" },
          ],
        },
        views: {
          name: "views",
          type: "int",
          label: "المشاهدات",
          labelEn: "Views",
          read: role !== "readonly",
          write: role === "admin",
          filterable: role === "readonly" ? false : ["eq", "gt", "gte", "lt", "lte"],
          sortable: role !== "readonly",
        },
        featured: {
          name: "featured",
          type: "bool",
          label: "مميز",
          labelEn: "Featured",
          read: true,
          write: role !== "readonly",
          filterable: ["eq", "ne"],
          sortable: true,
        },
        internalNotes: {
          name: "internalNotes",
          type: "string",
          label: "ملاحظات داخلية",
          labelEn: "Internal Notes",
          read: role !== "readonly",
          write: role === "admin",
          sensitive: true,
          filterable: false,
          sortable: false,
        },
        createdAt: {
          name: "createdAt",
          type: "date",
          label: "تاريخ الإنشاء",
          labelEn: "Created At",
          read: true,
          write: false,
          filterable: ["eq", "gt", "gte", "lt", "lte"],
          sortable: true,
        },
      },
    };
  }

  return {
    resource: "categories",
    primaryKey: "id",
    limits,
    fields: {
      id: { name: "id", type: "int", read: true, write: false, filterable: ["eq", "in"], sortable: true },
      title: { name: "title", type: "string", read: true, write: true, required: true, filterable: ["eq", "like"], sortable: true, searchable: true },
      titleEn: { name: "titleEn", type: "string", read: true, write: true, filterable: ["eq", "like"], sortable: true, searchable: true },
    },
  };
}

function getPostsFilterSchema(user: EffectiveUser) {
  const def = buildResourceDefinition("posts", user);
  const schema: Record<string, unknown> = {
    id: { type: "number", operator: "eq", placeholder: "#" },
    title: { type: "text", operator: "contains", placeholder: "ابحث في العنوان..." },
    categoryId: {
      type: "select",
      operator: "eq",
      options: categories.map((c) => ({ label: c.title, labelEn: c.titleEn, value: String(c.id) })),
    },
    status: {
      type: "multiSelect",
      operator: "in",
      options: [
        { label: "منشور", labelEn: "Published", value: "published" },
        { label: "مسودة", labelEn: "Draft", value: "draft" },
        { label: "مرفوض", labelEn: "Rejected", value: "rejected" },
      ],
    },
    featured: { type: "boolean", operator: "eq" },
    createdAt: { type: "dateRange", operator: "between" },
  };
  if (def.fields.views?.read) {
    schema.views = { type: "numberRange", operator: "between" };
  }
  return schema;
}

function parseContractFilters(req: Request): Array<{ field: string; op: string; value: string }> {
  const out: Array<{ field: string; op: string; value: string }> = [];
  const rawFilter = req.query.filter;
  if (rawFilter && typeof rawFilter === "object" && !Array.isArray(rawFilter)) {
    for (const [field, opsObj] of Object.entries(rawFilter as Record<string, unknown>)) {
      if (!opsObj || typeof opsObj !== "object" || Array.isArray(opsObj)) continue;
      for (const [op, rawVal] of Object.entries(opsObj as Record<string, unknown>)) {
        const vals = Array.isArray(rawVal) ? rawVal : [rawVal];
        for (const v of vals) {
          if (v !== undefined && v !== null && String(v) !== "") {
            out.push({ field, op, value: String(v) });
          }
        }
      }
    }
  }
  for (const [k, rawVal] of Object.entries(req.query)) {
    const match = /^filter\[([^\]]+)\]\[([^\]]+)\]$/.exec(k);
    if (!match) continue;
    const [, field, op] = match;
    const vals = Array.isArray(rawVal) ? rawVal : [rawVal];
    for (const v of vals) {
      if (v !== undefined && v !== null && String(v) !== "") {
        out.push({ field, op, value: String(v) });
      }
    }
  }
  return out;
}

function stripUnreadable<T extends Record<string, any>>(
  rows: T[],
  def: ReturnType<typeof buildResourceDefinition>
): T[] {
  const hiddenKeys = Object.values(def.fields)
    .filter((f) => f.read === false)
    .map((f) => f.name);
  if (hiddenKeys.length === 0) return rows;
  return rows.map((row) => {
    const copy = { ...row };
    for (const key of hiddenKeys) {
      delete copy[key];
    }
    return copy;
  });
}

function encodeCursor(offset: number, sig: string): string {
  return Buffer.from(JSON.stringify({ o: offset, s: sig }), "utf8").toString("base64url");
}

function decodeCursor(token: string, sig: string): number | null {
  try {
    const parsed = JSON.parse(Buffer.from(token, "base64url").toString("utf8")) as {
      o?: number;
      s?: string;
    };
    if (typeof parsed.o !== "number" || parsed.o < 0 || parsed.s !== sig) {
      return null;
    }
    return parsed.o;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "256kb" }));

  app.use("/api", (req: Request, res: Response, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
    res.setHeader("Access-Control-Expose-Headers", "X-Total-Count,Retry-After");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  app.post("/api/auth/login", (req: Request, res: Response) => {
    const { name, email, role: rawRole } = req.body ?? {};
    const role = normalizeRole(rawRole);
    const base = DEMO_USERS[role];
    const token = `sk_tok_${role}_${crypto.randomBytes(6).toString("hex")}`;
    const refreshToken = `sk_ref_${role}_${crypto.randomBytes(6).toString("hex")}`;
    const profile = { role, name: name || base.name, email: email || base.email };
    tokenStore.set(token, profile);
    refreshStore.set(refreshToken, profile);
    sendOk(res, {
      token,
      refreshToken,
      user: {
        id: base.userId,
        name: profile.name,
        email: profile.email,
        role,
      },
    });
  });

  app.post("/api/auth/refresh", (req: Request, res: Response) => {
    const { refreshToken } = req.body ?? {};
    const stored = typeof refreshToken === "string" ? refreshStore.get(refreshToken) : undefined;
    if (!stored) {
      sendErr(res, 401, "UNAUTHORIZED", "Invalid refresh token");
      return;
    }
    refreshStore.delete(refreshToken);
    const nextToken = `sk_tok_${stored.role}_${crypto.randomBytes(6).toString("hex")}`;
    const nextRefresh = `sk_ref_${stored.role}_${crypto.randomBytes(6).toString("hex")}`;
    tokenStore.set(nextToken, stored);
    refreshStore.set(nextRefresh, stored);
    sendOk(res, { token: nextToken, refreshToken: nextRefresh });
  });

  app.get("/api/auth/me", (req: Request, res: Response) => {
    const user = resolveUserFromReq(req);
    if (!user) {
      sendErr(res, 401, "UNAUTHORIZED", "Authentication required");
      return;
    }
    sendOk(res, user);
  });

  app.get("/api/resources/:resource", (req: Request, res: Response) => {
    const user = resolveUserFromReq(req);
    if (!user) {
      sendErr(res, 401, "UNAUTHORIZED", "Authentication required");
      return;
    }
    const resource = req.params.resource;
    if (resource !== "posts" && resource !== "categories") {
      sendErr(res, 404, "NOT_FOUND", `Unknown resource "${resource}"`);
      return;
    }
    sendOk(res, buildResourceDefinition(resource, user));
  });

  const handleListResource = (resourceName: "posts" | "categories") => (req: Request, res: Response) => {
    const user = resolveUserFromReq(req);
    if (!user) {
      sendErr(res, 401, "UNAUTHORIZED", "Authentication required");
      return;
    }
    if (!canUser(user, `${resourceName}.list`)) {
      sendErr(res, 403, "FORBIDDEN", `Missing permission ${resourceName}.list`);
      return;
    }

    const def = buildResourceDefinition(resourceName, user);
    const perPageRaw = req.query.per_page !== undefined ? Number(req.query.per_page) : def.limits.defaultPerPage;
    if (!Number.isFinite(perPageRaw) || perPageRaw < 1 || perPageRaw > def.limits.maxPerPage) {
      sendErr(res, 400, "LIMIT_EXCEEDED", `per_page must be between 1 and ${def.limits.maxPerPage}`, {
        field: "per_page",
      });
      return;
    }
    const perPage = Math.floor(perPageRaw);

    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (q.length > def.limits.maxQChars) {
      sendErr(res, 400, "LIMIT_EXCEEDED", `q exceeds ${def.limits.maxQChars} chars`, { field: "q" });
      return;
    }

    const sortParam = typeof req.query.sort === "string" ? req.query.sort.trim() : "";
    const sortTokens = sortParam ? sortParam.split(",").map((s) => s.trim()).filter(Boolean) : [];
    if (sortTokens.length > def.limits.maxSort) {
      sendErr(res, 400, "LIMIT_EXCEEDED", `Maximum ${def.limits.maxSort} sort fields allowed`);
      return;
    }
    for (const token of sortTokens) {
      const field = token.startsWith("-") ? token.slice(1) : token;
      const fDef = (def.fields as Record<string, any>)[field];
      if (!fDef) {
        sendErr(res, 400, "FIELD_NOT_ALLOWED", `Unknown sort field "${field}"`, { field });
        return;
      }
      if (fDef.read === false) {
        sendErr(res, 403, "FORBIDDEN_FIELD", `Field "${field}" is not readable`, { field });
        return;
      }
      if (!fDef.sortable) {
        sendErr(res, 400, "FIELD_NOT_ALLOWED", `Field "${field}" is not sortable`, { field });
        return;
      }
    }

    const conditions = parseContractFilters(req);
    if (conditions.length > def.limits.maxFilterConditions) {
      sendErr(res, 400, "LIMIT_EXCEEDED", `Maximum ${def.limits.maxFilterConditions} filter conditions allowed`);
      return;
    }

    for (const cond of conditions) {
      if (["startswith", "endswith", "or", "and", "null"].includes(cond.op)) {
        sendErr(res, 400, "OPERATOR_NOT_ALLOWED", `Operator "${cond.op}" is not supported`, {
          field: cond.field,
          operator: cond.op,
        });
        return;
      }
      const fDef = (def.fields as Record<string, any>)[cond.field];
      if (!fDef) {
        sendErr(res, 400, "FIELD_NOT_ALLOWED", `Unknown filter field "${cond.field}"`, {
          field: cond.field,
        });
        return;
      }
      if (fDef.read === false) {
        sendErr(res, 403, "FORBIDDEN_FIELD", `Field "${cond.field}" is not readable`, {
          field: cond.field,
        });
        return;
      }
      if (!Array.isArray(fDef.filterable) || !fDef.filterable.includes(cond.op)) {
        sendErr(res, 400, "OPERATOR_NOT_ALLOWED", `Operator "${cond.op}" not allowed on "${cond.field}"`, {
          field: cond.field,
          operator: cond.op,
        });
        return;
      }
    }

    const sourceList: Array<Record<string, any>> = resourceName === "posts" ? [...posts] : [...categories];
    let filtered = sourceList;

    if (q) {
      const qLower = q.toLowerCase();
      const searchableKeys = Object.values(def.fields)
        .filter((f: any) => f.read !== false && f.searchable === true)
        .map((f: any) => f.name);
      filtered = filtered.filter((item) =>
        searchableKeys.some((k) => String(item[k] ?? "").toLowerCase().includes(qLower))
      );
    }

    for (const cond of conditions) {
      const val = cond.value;
      filtered = filtered.filter((item) => {
        const cur = item[cond.field];
        switch (cond.op) {
          case "eq":
            return String(cur) === val;
          case "ne":
            return String(cur) !== val;
          case "like":
            return String(cur ?? "").toLowerCase().includes(val.toLowerCase());
          case "in": {
            const list = val.split(",").map((s) => s.trim()).filter(Boolean);
            return list.includes(String(cur));
          }
          case "gt":
            return typeof cur === "number" ? cur > Number(val) : String(cur ?? "") > val;
          case "gte":
            return typeof cur === "number" ? cur >= Number(val) : String(cur ?? "") >= val;
          case "lt":
            return typeof cur === "number" ? cur < Number(val) : String(cur ?? "") < val;
          case "lte":
            return typeof cur === "number" ? cur <= Number(val) : String(cur ?? "") <= val;
          default:
            return true;
        }
      });
    }

    if (sortTokens.length > 0) {
      filtered.sort((a, b) => {
        for (const token of sortTokens) {
          const desc = token.startsWith("-");
          const field = desc ? token.slice(1) : token;
          const av = a[field];
          const bv = b[field];
          if (av === bv) continue;
          const cmp =
            typeof av === "number" && typeof bv === "number"
              ? av - bv
              : String(av ?? "").localeCompare(String(bv ?? ""), undefined, { numeric: true });
          if (cmp !== 0) return desc ? -cmp : cmp;
        }
        return 0;
      });
    }

    const querySig = JSON.stringify({ resourceName, sortParam, q, conditions, perPage });
    let offset = 0;
    if (typeof req.query.after === "string" && req.query.after.trim() !== "") {
      const decoded = decodeCursor(req.query.after.trim(), querySig);
      if (decoded === null) {
        sendErr(res, 400, "INVALID_CURSOR", "Invalid or expired cursor");
        return;
      }
      offset = decoded;
    }

    const total = filtered.length;
    const pageRows = stripUnreadable(filtered.slice(offset, offset + perPage), def);
    const hasNext = offset + perPage < total;
    const nextCursor = hasNext ? encodeCursor(offset + perPage, querySig) : null;
    const prevCursor = offset > 0 ? encodeCursor(Math.max(0, offset - perPage), querySig) : null;

    const includeTotal = req.query.include_total === "true";
    const meta: Record<string, unknown> = {
      next: nextCursor,
      prev: prevCursor,
      ...(includeTotal ? { total } : {}),
    };

    sendOk(res, pageRows, meta);
  };

  app.get("/api/posts", handleListResource("posts"));
  app.get("/api/categories", handleListResource("categories"));

  app.get("/api/:resource/:id", (req: Request, res: Response) => {
    const resourceName = req.params.resource;
    if (resourceName !== "posts" && resourceName !== "categories") {
      sendErr(res, 404, "NOT_FOUND", "Resource not found");
      return;
    }
    const user = resolveUserFromReq(req);
    if (!user) {
      sendErr(res, 401, "UNAUTHORIZED", "Authentication required");
      return;
    }
    if (!canUser(user, `${resourceName}.show`)) {
      sendErr(res, 403, "FORBIDDEN", `Missing permission ${resourceName}.show`);
      return;
    }
    const list: Array<Record<string, any>> = resourceName === "posts" ? posts : categories;
    const found = list.find((item) => String(item.id) === String(req.params.id));
    if (!found) {
      sendErr(res, 404, "NOT_FOUND", "not found");
      return;
    }
    const def = buildResourceDefinition(resourceName, user);
    sendOk(res, stripUnreadable([found], def)[0]);
  });

  app.post("/api/batch", (req: Request, res: Response) => {
    const user = resolveUserFromReq(req);
    if (!user) {
      sendErr(res, 401, "UNAUTHORIZED", "Authentication required");
      return;
    }

    const atomic = req.query.atomic === "true";
    const body = req.body as Record<string, { create?: any[]; update?: any[]; delete?: any[] }>;
    if (!body || typeof body !== "object") {
      sendErr(res, 400, "BAD_REQUEST", "Invalid batch payload");
      return;
    }

    let opCount = 0;
    for (const ops of Object.values(body)) {
      opCount += (ops?.create?.length ?? 0) + (ops?.update?.length ?? 0) + (ops?.delete?.length ?? 0);
    }
    if (opCount > 100) {
      sendErr(res, 400, "LIMIT_EXCEEDED", "Maximum 100 operations per batch");
      return;
    }

    const snapshotPosts = atomic ? structuredClone(posts) : null;
    const snapshotCats = atomic ? structuredClone(categories) : null;

    const resultsByResource: Record<string, any[]> = {};
    let hadReject = false;

    for (const [resourceName, ops] of Object.entries(body)) {
      if (resourceName !== "posts" && resourceName !== "categories") continue;
      const def = buildResourceDefinition(resourceName, user);
      const out: any[] = [];
      const store: Array<Record<string, any>> = resourceName === "posts" ? posts : categories;

      for (const item of ops?.create ?? []) {
        if (!canUser(user, `${resourceName}.create`)) {
          hadReject = true;
          out.push({
            id: item?.id,
            status: "rejected",
            error: { code: "FORBIDDEN", message: `Missing permission ${resourceName}.create` },
          });
          continue;
        }

        const forbiddenField = Object.keys(item ?? {}).find((k) => {
          if (k === "id") return false;
          const fd = (def.fields as Record<string, any>)[k];
          return fd && fd.write === false;
        });
        if (forbiddenField) {
          hadReject = true;
          out.push({
            id: item?.id,
            status: "rejected",
            error: {
              code: "FORBIDDEN_FIELD",
              message: `Field "${forbiddenField}" is not writable`,
              details: { field: forbiddenField },
            },
          });
          continue;
        }

        if (item?.id !== undefined && store.some((r) => String(r.id) === String(item.id))) {
          hadReject = true;
          out.push({
            id: item.id,
            status: "rejected",
            error: { code: "ID_TAKEN", message: `ID "${item.id}" already exists` },
          });
          continue;
        }

        if (!item?.title || String(item.title).trim() === "") {
          hadReject = true;
          out.push({
            id: item?.id,
            status: "rejected",
            error: {
              code: "VALIDATION_ERROR",
              message: "Title is required",
              details: { field: "title", message: "Title is required" },
            },
          });
          continue;
        }

        if (resourceName === "posts") {
          const created: Post = {
            id: item.id ?? crypto.randomUUID(),
            title: String(item.title).trim(),
            content: String(item.content ?? "").trim() || "مقال جديد عبر العقد الموحّد.",
            status:
              item.status === "published" || item.status === "draft" || item.status === "rejected"
                ? item.status
                : "draft",
            categoryId: Number(item.categoryId) || 1,
            views: Number(item.views) || 0,
            featured: Boolean(item.featured),
            internalNotes: item.internalNotes ? String(item.internalNotes) : "",
            createdAt: new Date().toISOString().slice(0, 10),
          };
          posts.unshift(created);
          out.push({ id: created.id, status: "applied", data: stripUnreadable([created], def)[0] });
        } else {
          const created: Category = {
            id: item.id ?? nextCategoryId++,
            title: String(item.title).trim(),
            titleEn: String(item.titleEn || item.title).trim(),
          };
          categories.push(created);
          out.push({ id: created.id, status: "applied", data: created });
        }
      }

      for (const patch of ops?.update ?? []) {
        if (!canUser(user, `${resourceName}.edit`)) {
          hadReject = true;
          out.push({
            id: patch?.id,
            status: "rejected",
            error: { code: "FORBIDDEN", message: `Missing permission ${resourceName}.edit` },
          });
          continue;
        }
        const idx = store.findIndex((r) => String(r.id) === String(patch?.id));
        if (idx === -1) {
          out.push({ id: patch?.id, status: "ignored", reason: "already_deleted" });
          continue;
        }
        const forbiddenField = Object.keys(patch ?? {}).find((k) => {
          if (k === "id") return false;
          const fd = (def.fields as Record<string, any>)[k];
          return fd && fd.write === false;
        });
        if (forbiddenField) {
          hadReject = true;
          out.push({
            id: patch?.id,
            status: "rejected",
            error: {
              code: "FORBIDDEN_FIELD",
              message: `Field "${forbiddenField}" is not writable`,
              details: { field: forbiddenField },
            },
          });
          continue;
        }

        const current = store[idx];
        const nextRow = { ...current, ...patch, id: current.id };
        if (resourceName === "posts") {
          if (patch.categoryId !== undefined) {
            nextRow.categoryId = patch.categoryId === null ? null : Number(patch.categoryId);
          }
          if (patch.views !== undefined) {
            nextRow.views = patch.views === null ? null : Number(patch.views);
          }
        }
        store[idx] = nextRow;
        out.push({ id: current.id, status: "applied", data: stripUnreadable([nextRow], def)[0] });
      }

      for (const delId of ops?.delete ?? []) {
        if (!canUser(user, `${resourceName}.delete`)) {
          hadReject = true;
          out.push({
            id: delId,
            status: "rejected",
            error: { code: "FORBIDDEN", message: `Missing permission ${resourceName}.delete` },
          });
          continue;
        }
        const idx = store.findIndex((r) => String(r.id) === String(delId));
        if (idx === -1) {
          out.push({ id: delId, status: "ignored", reason: "already_deleted" });
          continue;
        }
        const [removed] = store.splice(idx, 1);
        out.push({ id: removed.id, status: "applied", data: stripUnreadable([removed], def)[0] });
      }

      resultsByResource[resourceName] = out;
    }

    if (atomic && hadReject) {
      if (snapshotPosts) posts = snapshotPosts;
      if (snapshotCats) categories = snapshotCats;
      for (const arr of Object.values(resultsByResource)) {
        for (const item of arr) {
          if (item.status === "applied") {
            item.status = "rolled_back";
          }
        }
      }
      sendErr(res, 409, "BATCH_CANCELLED", "batch cancelled", { results: resultsByResource });
      return;
    }

    sendOk(res, resultsByResource);
  });

  app.get("/api/stats", (_req: Request, res: Response) => {
    const publishedCount = posts.filter((p) => p.status === "published").length;
    const draftCount = posts.filter((p) => p.status === "draft").length;
    const rejectedCount = posts.filter((p) => p.status === "rejected").length;
    const totalViews = posts.reduce((acc, p) => acc + p.views, 0);
    sendOk(res, {
      totalPosts: posts.length,
      publishedCount,
      draftCount,
      rejectedCount,
      totalCategories: categories.length,
      totalViews,
      serverTime: new Date().toISOString(),
    });
  });

  app.post("/api/reset", (_req: Request, res: Response) => {
    categories = structuredClone(initialCategories);
    posts = structuredClone(initialPosts);
    nextCategoryId = 5;
    sendOk(res, { totalPosts: posts.length });
  });

  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
