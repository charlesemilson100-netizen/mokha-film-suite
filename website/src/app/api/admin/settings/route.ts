import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getSiteSettings } from "@/lib/content";
import { getAdminSession } from "@/lib/session";

const overridePath = path.join(process.cwd(), "src/content/settings.override.json");

export async function GET() {
  return NextResponse.json(getSiteSettings());
}

export async function PUT(request: Request) {
  const session = await getAdminSession();
  if (!session.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  await fs.writeFile(overridePath, JSON.stringify(body, null, 2));
  return NextResponse.json({ ok: true });
}
