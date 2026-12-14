import { NextResponse } from "next/server";
import { getAdminSession, verifyAdminCredentials } from "@/lib/session";

export async function POST(request: Request) {
  const body = await request.json();
  const username = String(body.username || "");
  const password = String(body.password || "");

  if (!verifyAdminCredentials(username, password)) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  const session = await getAdminSession();
  session.isAdmin = true;
  await session.save();
  return NextResponse.json({ ok: true });
}
