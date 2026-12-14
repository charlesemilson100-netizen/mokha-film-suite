import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/session";

const uploadDir = path.join(process.cwd(), "public", "uploads");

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

  await fs.mkdir(uploadDir, { recursive: true });
  const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
  const filename = `${Date.now()}-${safe}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(path.join(uploadDir, filename), buffer);

  const url = `/uploads/${filename}`;
  return NextResponse.json({
    ok: true,
    url,
    note:
      process.env.VERCEL === "1"
        ? "Uploads on Vercel are ephemeral. Prefer hosting images on your CDN / Sanity / Drive public URL for permanence."
        : undefined,
  });
}
