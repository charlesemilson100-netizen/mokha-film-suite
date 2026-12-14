import { NextResponse } from "next/server";
import { getSiteSettings } from "@/lib/content";
import { upsertProjects } from "@/lib/projects-store";
import { getAdminSession } from "@/lib/session";
import type { ProjectCategory } from "@/lib/types";
import {
  extractChannelId,
  extractPlaylistId,
  fetchChannelVideos,
  fetchPlaylistVideos,
  projectFromVideoUrl,
} from "@/lib/youtube";

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const site = getSiteSettings();
  const category = (body.category || "films") as ProjectCategory;
  const limit = Math.min(Number(body.limit) || 15, 30);

  const playlistInput = String(body.playlist || body.playlistId || site.youtubePlaylistId || "");
  const channelInput = String(body.channel || body.channelId || site.youtubeChannelId || "");

  const playlistId = playlistInput ? extractPlaylistId(playlistInput) || playlistInput : null;
  const channelId = channelInput ? extractChannelId(channelInput) || channelInput : null;

  try {
    let videos: { id: string; title: string; published: string }[] = [];

    if (playlistId && (playlistId.startsWith("PL") || playlistId.length > 10)) {
      videos = await fetchPlaylistVideos(playlistId);
    } else if (channelId && channelId.startsWith("UC")) {
      videos = await fetchChannelVideos(channelId);
    } else {
      return NextResponse.json(
        {
          error:
            "Provide a YouTube playlist URL/ID or channel ID (UC…). Find channel ID in YouTube Studio → Settings, or paste a playlist link.",
        },
        { status: 400 },
      );
    }

    const slice = videos.slice(0, limit);
    const built = [];
    for (const [index, video] of slice.entries()) {
      const result = await projectFromVideoUrl(`https://www.youtube.com/watch?v=${video.id}`, {
        category,
        featured: index < 2,
        source: "youtube-sync",
        sortOrder: 20 + index,
      });
      if (result.ok) {
        result.project.title = video.title || result.project.title;
        result.project.synopsis = video.title;
        result.project.description = video.title;
        if (video.published) {
          result.project.year = new Date(video.published).getFullYear();
        }
        built.push(result.project);
      }
    }

    const result = await upsertProjects(built);
    return NextResponse.json({
      ok: true,
      fetched: videos.length,
      imported: result.added,
      skipped: result.skipped,
      source: playlistId ? `playlist:${playlistId}` : `channel:${channelId}`,
      note:
        process.env.VERCEL === "1"
          ? "Synced into this deployment’s file store (ephemeral). For lasting sync, connect Sanity or commit the store file."
          : undefined,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Sync failed" },
      { status: 502 },
    );
  }
}
