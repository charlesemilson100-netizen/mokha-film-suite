import "server-only";

import { createHash, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { durableBackend, readDurableJson, writeDurableJson } from "@/lib/durable-json";

export type AdminAuthRecord = {
  username: string;
  /** scrypt hash as salt:hash hex */
  passwordHash: string;
  updatedAt: string;
  /** bump to invalidate old sessions after credential change */
  credentialVersion: number;
};

const STORE_NAME = "admin-auth.json";

function hashPassword(password: string, salt?: Buffer): string {
  const realSalt = salt || randomBytes(16);
  const hash = scryptSync(password, realSalt, 64);
  return `${realSalt.toString("hex")}:${hash.toString("hex")}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

async function readAuthRecord(): Promise<AdminAuthRecord | null> {
  const data = await readDurableJson<AdminAuthRecord | null>(STORE_NAME, null);
  if (data?.username && data?.passwordHash) return data;
  return null;
}

function envFallback(): AdminAuthRecord {
  const username = process.env.ADMIN_USERNAME || "charles";
  const password = process.env.ADMIN_PASSWORD || "mokhafilm";
  const salt = createHash("sha256").update(`mr-re-salt:${username}`).digest().subarray(0, 16);
  return {
    username,
    passwordHash: hashPassword(password, salt),
    updatedAt: new Date(0).toISOString(),
    credentialVersion: 1,
  };
}

export async function getAdminAuth(): Promise<AdminAuthRecord> {
  const fromStore = await readAuthRecord();
  if (fromStore) return fromStore;
  return envFallback();
}

export async function verifyAdminLogin(
  username: string,
  password: string,
): Promise<{ ok: true; auth: AdminAuthRecord } | { ok: false }> {
  const auth = await getAdminAuth();
  if (username !== auth.username) return { ok: false };
  if (!verifyPassword(password, auth.passwordHash)) return { ok: false };
  return { ok: true, auth };
}

export function validateNewPassword(password: string): string | null {
  if (password.length < 10) return "Password must be at least 10 characters";
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must include letters and numbers";
  }
  return null;
}

export async function updateAdminCredentials(input: {
  currentPassword: string;
  newUsername: string;
  newPassword?: string;
}): Promise<{ ok: true; auth: AdminAuthRecord } | { ok: false; error: string }> {
  const current = await getAdminAuth();
  if (!verifyPassword(input.currentPassword, current.passwordHash)) {
    return { ok: false, error: "Current password is incorrect" };
  }

  const newUsername = input.newUsername.trim();
  if (newUsername.length < 3) {
    return { ok: false, error: "Username must be at least 3 characters" };
  }

  let passwordHash = current.passwordHash;
  if (input.newPassword) {
    const problem = validateNewPassword(input.newPassword);
    if (problem) return { ok: false, error: problem };
    passwordHash = hashPassword(input.newPassword);
  }

  const next: AdminAuthRecord = {
    username: newUsername,
    passwordHash,
    updatedAt: new Date().toISOString(),
    credentialVersion: (current.credentialVersion || 1) + 1,
  };

  try {
    await writeDurableJson(STORE_NAME, next);
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Could not save credentials. Ensure BLOB_READ_WRITE_TOKEN is set on Vercel.",
    };
  }

  return { ok: true, auth: next };
}

export async function getAuthStatus() {
  const fromStore = await readAuthRecord();
  const auth = fromStore || envFallback();
  return {
    username: auth.username,
    source: fromStore ? ("file" as const) : ("env" as const),
    updatedAt: auth.updatedAt,
    credentialVersion: auth.credentialVersion || 1,
    usingDefaultEnvPassword: !fromStore && !process.env.ADMIN_PASSWORD,
    backend: durableBackend(),
  };
}
