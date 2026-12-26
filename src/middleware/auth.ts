/** Express auth middleware verifying Firebase ID tokens and syncing users into PostgreSQL. */
import type { NextFunction, Request, Response } from "express";
import type { DecodedIdToken } from "firebase-admin/auth";
import { DEMO_USERS } from "../../server/demoDb/seed.ts";
import type { EffectiveUser } from "../../server/demoDb/types.ts";
import { getOrCreateUser, normalizeRole } from "../db/users.ts";
import { adminAuth } from "../lib/firebase-admin.ts";

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  effectiveUser?: EffectiveUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Unauthorized: Missing token" },
    });
    return;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    res.status(401).json({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Unauthorized: Empty token" },
    });
    return;
  }

  let decoded: DecodedIdToken;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error("Error verifying Firebase ID token:", error);
    res.status(401).json({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Unauthorized: Invalid token" },
    });
    return;
  }

  try {
    const dbUser = await getOrCreateUser(
      decoded.uid,
      decoded.email ?? "",
      decoded.name ?? "",
    );
    const role = normalizeRole(dbUser.role);
    const base = DEMO_USERS[role];
    req.firebaseUser = decoded;
    req.effectiveUser = {
      ...base,
      userId: decoded.uid,
      name: dbUser.name || decoded.name || base.name,
      email: dbUser.email || decoded.email || base.email,
      role,
    };
    next();
  } catch (error) {
    console.error("Failed to sync authenticated user:", error);
    res.status(500).json({
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Failed to load user profile." },
    });
  }
};
