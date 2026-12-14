import { NextResponse } from "next/server";
import { getAuthStatus, updateAdminCredentials } from "@/lib/admin-auth";
import { getAdminSession } from "@/lib/session";

export async function GET() {
  const session = await getAdminSession();
  if (!session.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const status = await getAuthStatus();
  return NextResponse.json({
    ...status,
    session: {
      username: session.username || status.username,
      loggedInAt: session.loggedInAt || null,
      credentialVersion: session.credentialVersion || status.credentialVersion,
    },
  });
}

export async function PUT(request: Request) {
  const session = await getAdminSession();
  if (!session.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const currentPassword = String(body.currentPassword || "");
  const newUsername = String(body.newUsername || "").trim();
  const newPassword = String(body.newPassword || "");
  const confirmPassword = String(body.confirmPassword || "");

  if (!currentPassword || !newUsername) {
    return NextResponse.json({ error: "Current password and username are required" }, { status: 400 });
  }

  if (newPassword) {
    if (newPassword !== confirmPassword) {
      return NextResponse.json({ error: "New passwords do not match" }, { status: 400 });
    }
  }

  const result = await updateAdminCredentials({
    currentPassword,
    newUsername,
    newPassword: newPassword || undefined,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  // Force re-login after credential change
  session.destroy();

  return NextResponse.json({
    ok: true,
    message: "Credentials updated. Please sign in again.",
    username: result.auth.username,
    source: "file",
    note:
      process.env.VERCEL === "1"
        ? "On Vercel, also update ADMIN_USERNAME / ADMIN_PASSWORD in Project → Settings → Environment Variables so credentials survive redeploys."
        : undefined,
  });
}
