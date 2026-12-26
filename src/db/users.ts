/** Atomic Firebase user sync and role persistence against PostgreSQL users table. */
import { eq } from "drizzle-orm";
import type { DemoRole } from "../../server/demoDb/types.ts";
import { db } from "./index.ts";
import { users } from "./schema.ts";

export function normalizeRole(raw?: string): DemoRole {
  if (raw === "editor") return "editor";
  if (raw === "readonly" || raw === "viewer") return "readonly";
  return "admin";
}

export async function getOrCreateUser(uid: string, email: string, name?: string) {
  try {
    const safeName = (name ?? "").trim();
    const result = await db
      .insert(users)
      .values({ uid, email, name: safeName, role: "admin" })
      .onConflictDoUpdate({
        target: users.uid,
        set: safeName ? { email, name: safeName } : { email },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error("Database user upsert failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function updateUserRole(uid: string, role: DemoRole) {
  try {
    const result = await db
      .update(users)
      .set({ role })
      .where(eq(users.uid, uid))
      .returning();
    return result[0] ?? null;
  } catch (error) {
    console.error("Database role update failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}
