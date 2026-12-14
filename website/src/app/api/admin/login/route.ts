import { NextResponse } from "next/server";
import { verifyAdminLogin } from "@/lib/admin-auth";
import { getAdminSession } from "@/lib/session";

const attempts = new Map<string, { count: number; resetAt: number }>();

function clientKey(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}

function rateLimit(key: string): boolean {
  const now = Date.now();
  const row = attempts.get(key);
  if (!row || row.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (row.count >= 8) return false;
  row.count += 1;
  return true;
}

export async function POST(request: Request) {
  const key = clientKey(request);
  if (!rateLimit(key)) {
    return NextResponse.json(
      { error: "Too many login attempts. Try again in 15 minutes." },
      { status: 429 },
    );
  }

  const body = await request.json();
  const username = String(body.username || "");
  const password = String(body.password || "");

  const result = await verifyAdminLogin(username, password);
  if (!result.ok) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  const session = await getAdminSession();
  session.isAdmin = true;
  session.username = result.auth.username;
  session.credentialVersion = result.auth.credentialVersion;
  session.loggedInAt = new Date().toISOString();
  await session.save();

  attempts.delete(key);
  return NextResponse.json({ ok: true, username: result.auth.username });
}
