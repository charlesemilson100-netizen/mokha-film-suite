import { NextResponse } from "next/server";
import { getSiteSettings } from "@/lib/content";
import { durableBackend, readDurableJson, writeDurableJson } from "@/lib/durable-json";
import { getAdminSession } from "@/lib/session";

const STORE_NAME = "settings.override.json";

export async function GET() {
  const override = await readDurableJson<Record<string, unknown>>(STORE_NAME, {});
  // Merge for response convenience
  return NextResponse.json({
    ...getSiteSettings(),
    ...override,
    _backend: durableBackend(),
  });
}

export async function PUT(request: Request) {
  const session = await getAdminSession();
  if (!session.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  await writeDurableJson(STORE_NAME, body);
  return NextResponse.json({
    ok: true,
    backend: durableBackend(),
  });
}
