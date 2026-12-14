import { NextResponse } from "next/server";
import { durableBackend } from "@/lib/durable-json";
import {
  getMergedProjects,
  hideProject,
  patchProject,
  readProjectsStore,
  upsertProjects,
} from "@/lib/projects-store";
import { getAdminSession } from "@/lib/session";
import type { Project, ProjectCategory } from "@/lib/types";
import { projectFromVideoUrl } from "@/lib/youtube";

export async function GET() {
  const session = await getAdminSession();
  if (!session.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [projects, store] = await Promise.all([getMergedProjects(), readProjectsStore()]);
  const backend = durableBackend();
  return NextResponse.json({
    projects,
    storeMeta: {
      customCount: store.custom.length,
      hiddenCount: store.hiddenIds.length,
      updatedAt: store.updatedAt,
      backend,
      vercelEphemeral: process.env.VERCEL === "1" && backend !== "blob",
    },
  });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const mode = String(body.mode || "manual");

  if (mode === "manual") {
    const url = String(body.url || body.youtubeUrl || "");
    const category = (body.category || "films") as ProjectCategory;
    const featured = Boolean(body.featured);
    const titleOverride = String(body.title || "").trim();

    const built = await projectFromVideoUrl(url, {
      category,
      featured,
      source: "manual",
      sortOrder: Number(body.sortOrder) || 50,
    });

    if (!built.ok) {
      return NextResponse.json({ error: built.error }, { status: 400 });
    }

    if (titleOverride) {
      built.project.title = titleOverride;
      built.project.synopsis = titleOverride;
      built.project.description = titleOverride;
    }

    const result = await upsertProjects([built.project]);
    return NextResponse.json({
      ok: true,
      added: result.added,
      skipped: result.skipped,
      project: built.project,
      backend: result.backend,
    });
  }

  if (mode === "bulk") {
    const raw = String(body.urls || body.text || "");
    const lines = raw
      .split(/[\n,]+/)
      .map((l) => l.trim())
      .filter(Boolean);
    const category = (body.category || "films") as ProjectCategory;
    const projects: Project[] = [];
    const errors: { line: string; error: string }[] = [];

    for (const [index, line] of lines.entries()) {
      const built = await projectFromVideoUrl(line, {
        category,
        featured: false,
        source: "bulk",
        sortOrder: 80 + index,
      });
      if (built.ok) projects.push(built.project);
      else errors.push({ line: built.line, error: built.error });
    }

    const result = await upsertProjects(projects);
    return NextResponse.json({
      ok: true,
      added: result.added,
      skipped: result.skipped,
      errors,
      backend: result.backend,
    });
  }

  return NextResponse.json({ error: "Unknown mode" }, { status: 400 });
}

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const id = String(body.id || "");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const patch: Partial<Project> = {};
  if (typeof body.customThumb === "string") patch.customThumb = body.customThumb;
  if (typeof body.coverImage === "string") patch.coverImage = body.coverImage;
  if (typeof body.videoUrl === "string") patch.videoUrl = body.videoUrl;
  if (typeof body.title === "string") patch.title = body.title;
  if (typeof body.featured === "boolean") patch.featured = body.featured;
  if (typeof body.youtubeThumb === "string") patch.youtubeThumb = body.youtubeThumb;

  const result = await patchProject(id, patch);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 404 });
  return NextResponse.json({
    ok: true,
    project: result.project,
    note:
      process.env.VERCEL === "1"
        ? "Custom thumbs / direct video URLs saved to this deployment’s file store (ephemeral)."
        : undefined,
  });
}

export async function DELETE(request: Request) {
  const session = await getAdminSession();
  if (!session.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const id = String(body.id || "");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const store = await hideProject(id);
  return NextResponse.json({ ok: true, store });
}
