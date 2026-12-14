import { NextResponse } from "next/server";
import { durableBackend, putDurableFile } from "@/lib/durable-json";
import { getAdminSession } from "@/lib/session";

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await request.formData();
  const file = form.get("file");
  const kind = String(form.get("kind") || "image");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file required" }, { status: 400 });
  }

  if (!file.type.startsWith("image/") && kind === "image") {
    return NextResponse.json({ error: "Only image uploads for logos/thumbs/portraits" }, { status: 400 });
  }

  if (file.size > 6 * 1024 * 1024) {
    return NextResponse.json({ error: "Max 6MB upload" }, { status: 400 });
  }

  const uploaded = await putDurableFile(file.name, await file.arrayBuffer(), file.type || "image/jpeg");

  return NextResponse.json({
    ok: true,
    url: uploaded.url,
    backend: durableBackend(),
  });
}
