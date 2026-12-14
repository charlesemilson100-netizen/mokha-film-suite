import { NextResponse } from "next/server";
import {
  addComment,
  getEngagementSummaries,
  getProjectEngagement,
  recordView,
  toggleLike,
} from "@/lib/engagement";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const ids = searchParams.get("ids");
  if (ids) {
    const projectIds = ids
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 80);
    const summaries = await getEngagementSummaries(projectIds);
    return NextResponse.json({ summaries });
  }

  const projectId = searchParams.get("projectId");
  if (!projectId) {
    return NextResponse.json({ error: "projectId required" }, { status: 400 });
  }
  const data = await getProjectEngagement(projectId);
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  try {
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

    if (action === "view") {
      const visitorKey = String(body.visitorKey || "anon").slice(0, 80);
      const result = await recordView(projectId, visitorKey);
      return NextResponse.json(result);
    }

    if (action === "comment") {
      const name = String(body.name || "");
      const message = String(body.message || "");
      try {
        const comment = await addComment({ projectId, name, message });
        return NextResponse.json({ ok: true, comment });
      } catch (err) {
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "Could not post comment" },
          { status: 400 },
        );
      }
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    console.error("[engagement]", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not save. Check that Blob storage is configured on Vercel.",
      },
      { status: 500 },
    );
  }
}
