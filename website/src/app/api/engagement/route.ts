import { NextResponse } from "next/server";
import { addComment, getProjectEngagement, toggleLike } from "@/lib/engagement";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const projectId = searchParams.get("projectId");
  if (!projectId) {
    return NextResponse.json({ error: "projectId required" }, { status: 400 });
  }
  const data = await getProjectEngagement(projectId);
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const body = await request.json();
  const action = String(body.action || "");
  const projectId = String(body.projectId || "");
  if (!projectId) {
    return NextResponse.json({ error: "projectId required" }, { status: 400 });
  }

  if (action === "like") {
    const visitorKey = String(body.visitorKey || "anon").slice(0, 80);
    const result = await toggleLike(projectId, visitorKey);
    return NextResponse.json(result);
  }

  if (action === "comment") {
    const name = String(body.name || "").trim();
    const message = String(body.message || "").trim();
    if (name.length < 2 || message.length < 2) {
      return NextResponse.json({ error: "Name and message required" }, { status: 400 });
    }
    const comment = await addComment({ projectId, name, message });
    return NextResponse.json({ ok: true, comment });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
