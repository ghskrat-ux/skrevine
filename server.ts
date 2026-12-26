/** Express server providing Firebase-authenticated generic query/suggest endpoints and CRUD operations over Cloud SQL. */
import crypto from "crypto";
import express from "express";
import type { Response } from "express";
import path from "path";
import { fileURLToPath } from "url";
import { DEMO_RESOURCES, isDemoResource } from "./server/demoDb/index.ts";
import { buildResourceDefinition } from "./server/demoDb/resourceDefs.ts";
import { DEMO_USERS } from "./server/demoDb/seed.ts";
import type { DemoResourceName, EffectiveUser } from "./server/demoDb/types.ts";
import { createGenericQueryHandlers } from "./server/query/queryHandlers.ts";
import { TABLE_NAMES } from "./shared/tableRegistry.ts";
import { db } from "./src/db/index.ts";
import {
  createRow,
  deleteRow,
  getRefs,
  getRowById,
  getStats,
  resetAndSeedDatabase,
  updateRow,
} from "./src/db/repository.ts";
import { normalizeRole, updateUserRole } from "./src/db/users.ts";
import { requireAuth, type AuthRequest } from "./src/middleware/auth.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class BatchCancelledError extends Error {
  results: Record<string, any[]>;
  constructor(results: Record<string, any[]>) {
    super("batch cancelled");
    this.results = results;
  }
}

const makeReqId = () =>
  crypto.randomUUID?.() ?? `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

function sendOk(res: Response, data: unknown, meta: Record<string, unknown> = {}, status = 200) {
  res.status(status).json({ ok: true, data, meta: { request_id: makeReqId(), ...meta } });
}

function sendErr(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: Record<string, unknown>,
) {
  res.status(status).json({
    ok: false,
    error: { code, message, ...(details ? { details } : {}) },
    meta: { request_id: makeReqId() },
  });
}

const matchesPerm = (pattern: string, target: string) =>
  pattern === "*" || pattern === target || (pattern.endsWith(".*") && target.startsWith(pattern.slice(0, -1)));

const canUser = (user: EffectiveUser | null | undefined, perm: string) =>
  Boolean(user && !user.deny.some((p) => matchesPerm(p, perm)) && user.permissions.some((p) => matchesPerm(p, perm)));

async function getDef(resource: DemoResourceName, user: EffectiveUser) {
  const refs = await getRefs();
  return buildResourceDefinition(resource, user, refs);
}

function stripUnreadable<T extends Record<string, any>>(
  rows: T[],
  def: Awaited<ReturnType<typeof getDef>>,
): T[] {
  const hidden = Object.values(def.fields)
    .filter((f: any) => f.read === false)
    .map((f: any) => f.name);
  if (hidden.length === 0) return rows;
  return rows.map((row) => {
    const copy = { ...row };
    for (const k of hidden) delete copy[k];
    return copy;
  });
}

function handleRouteError(res: Response, error: unknown, fallback: string) {
  console.error(fallback, error);
  const message = error instanceof Error ? error.message : fallback;
  return sendErr(res, 500, "INTERNAL_ERROR", message);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));
  app.use("/demo-media", express.static(path.resolve(__dirname, "public/demo-media")));

  app.use("/api", (req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  const { handleQuery, handleSuggest } = createGenericQueryHandlers(sendOk, sendErr, db);

  app.get("/api/auth/me", requireAuth, (req: AuthRequest, res) => {
    sendOk(res, req.effectiveUser!);
  });

  app.post("/api/auth/role", requireAuth, async (req: AuthRequest, res) => {
    try {
      const role = normalizeRole(req.body?.role);
      const uid = req.firebaseUser!.uid;
      const updated = await updateUserRole(uid, role);
      const base = DEMO_USERS[role];
      sendOk(res, {
        ...base,
        userId: uid,
        name: updated?.name || req.effectiveUser!.name,
        email: updated?.email || req.effectiveUser!.email,
        role,
      });
    } catch (error) {
      handleRouteError(res, error, "Failed to update role:");
    }
  });

  // Generic query & suggest endpoints for all registered tables and "unified"
  app.get("/api/query/:table", requireAuth, handleQuery);
  app.get("/api/suggest/:table", requireAuth, handleSuggest);

  app.get("/api/resources/:resource", requireAuth, async (req: AuthRequest, res) => {
    if (!isDemoResource(req.params.resource)) {
      return sendErr(res, 404, "NOT_FOUND", `Unknown resource "${req.params.resource}"`);
    }
    try {
      sendOk(res, await getDef(req.params.resource, req.effectiveUser!));
    } catch (error) {
      handleRouteError(res, error, "Failed to load resource definition:");
    }
  });

  app.post("/api/reset", requireAuth, async (req: AuthRequest, res) => {
    if (!canUser(req.effectiveUser, "records.delete")) {
      return sendErr(res, 403, "FORBIDDEN", "Missing admin permission to reset data");
    }
    try {
      const counts = await resetAndSeedDatabase();
      sendOk(res, { reset: true, counts });
    } catch (error) {
      handleRouteError(res, error, "Failed to reset database:");
    }
  });

  app.get("/api/stats", requireAuth, async (_req: AuthRequest, res) => {
    try {
      sendOk(res, await getStats());
    } catch (error) {
      handleRouteError(res, error, "Failed to fetch stats:");
    }
  });

  app.post("/api/batch", requireAuth, async (req: AuthRequest, res) => {
    const user = req.effectiveUser!;
    const atomic = req.query.atomic === "true";
    const body = req.body as Record<string, { create?: any[]; update?: any[]; delete?: any[] }>;
    if (!body || typeof body !== "object") return sendErr(res, 400, "BAD_REQUEST", "Invalid batch payload");

    const opCount = Object.values(body).reduce(
      (acc, ops) => acc + (ops?.create?.length ?? 0) + (ops?.update?.length ?? 0) + (ops?.delete?.length ?? 0),
      0,
    );
    if (opCount > 100) return sendErr(res, 400, "LIMIT_EXCEEDED", "Maximum 100 operations per batch");

    const executeBatch = async (executor: Parameters<Parameters<typeof db.transaction>[0]>[0] | typeof db) => {
      const refs = await getRefs(executor);
      const results: Record<string, any[]> = {};
      let hadReject = false;

      for (const [resourceName, ops] of Object.entries(body)) {
        if (!isDemoResource(resourceName)) continue;
        const def = buildResourceDefinition(resourceName, user, refs);
        const out: any[] = [];

        for (const item of ops?.create ?? []) {
          if (!canUser(user, `${resourceName}.create`)) {
            hadReject = true;
            out.push({ id: item?.id, status: "rejected", error: { code: "FORBIDDEN", message: `Missing ${resourceName}.create` } });
            continue;
          }
          const created = await createRow(resourceName, item ?? {}, executor);
          out.push({ id: created.id, status: "applied", data: stripUnreadable([created], def)[0] });
        }
        for (const patch of ops?.update ?? []) {
          if (!canUser(user, `${resourceName}.edit`)) {
            hadReject = true;
            out.push({ id: patch?.id, status: "rejected", error: { code: "FORBIDDEN", message: `Missing ${resourceName}.edit` } });
            continue;
          }
          const updated = await updateRow(resourceName, patch?.id, patch ?? {}, executor);
          if (!updated) {
            out.push({ id: patch?.id, status: "ignored", reason: "already_deleted" });
          } else {
            out.push({ id: updated.id, status: "applied", data: stripUnreadable([updated], def)[0] });
          }
        }
        for (const delId of ops?.delete ?? []) {
          if (!canUser(user, `${resourceName}.delete`)) {
            hadReject = true;
            out.push({ id: delId, status: "rejected", error: { code: "FORBIDDEN", message: `Missing ${resourceName}.delete` } });
            continue;
          }
          const removed = await deleteRow(resourceName, delId, executor);
          out.push(
            removed
              ? { id: removed.id, status: "applied", data: stripUnreadable([removed], def)[0] }
              : { id: delId, status: "ignored", reason: "already_deleted" },
          );
        }
        results[resourceName] = out;
      }

      if (atomic && hadReject) {
        Object.values(results).forEach((arr) =>
          arr.forEach((it) => {
            if (it.status === "applied") it.status = "rolled_back";
          }),
        );
        throw new BatchCancelledError(results);
      }
      return results;
    };

    try {
      const results = atomic
        ? await db.transaction(async (tx) => executeBatch(tx))
        : await executeBatch(db);
      sendOk(res, results);
    } catch (error) {
      if (error instanceof BatchCancelledError) {
        return sendErr(res, 409, "BATCH_CANCELLED", "batch cancelled", { results: error.results });
      }
      handleRouteError(res, error, "Batch operation failed:");
    }
  });

  app.get("/api/:resource/:id", requireAuth, async (req: AuthRequest, res) => {
    const resourceName = req.params.resource;
    if (!isDemoResource(resourceName)) return sendErr(res, 404, "NOT_FOUND", "Resource not found");
    const user = req.effectiveUser!;
    if (!canUser(user, `${resourceName}.show`)) {
      return sendErr(res, 403, "FORBIDDEN", `Missing ${resourceName}.show`);
    }
    try {
      const [found, def] = await Promise.all([
        getRowById(resourceName, req.params.id),
        getDef(resourceName, user),
      ]);
      if (!found) return sendErr(res, 404, "NOT_FOUND", "not found");
      sendOk(res, stripUnreadable([found], def)[0]);
    } catch (error) {
      handleRouteError(res, error, `Failed to fetch ${resourceName}:${req.params.id}:`);
    }
  });

  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => res.sendFile(path.join(distPath, "index.html")));
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT} (query: ${TABLE_NAMES.join(", ")}, unified; resources: ${DEMO_RESOURCES.join(", ")})`);
  });
}

startServer();
