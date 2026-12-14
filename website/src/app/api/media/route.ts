import { NextResponse } from "next/server";
import { readDurableBinary } from "@/lib/durable-json";

/** Streams private Blob uploads for logos / custom thumbs. */
export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("key");
  if (!key || !key.startsWith("mr-re/uploads/")) {
    return NextResponse.json({ error: "Invalid media key" }, { status: 400 });
  }

  const file = await readDurableBinary(key);
  if (!file) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(file.stream, {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "public, max-age=86400, immutable",
    },
  });
}
