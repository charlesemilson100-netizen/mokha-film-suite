import { NextResponse } from "next/server";
import { getSiteSettings } from "@/lib/content";
import { upsertProjects } from "@/lib/projects-store";
import {
  extractChannelId,
  extractPlaylistId,
  fetchChannelVideos,
  fetchPlaylistVideos,
  projectFromVideoUrl,
  youtubeThumb,
} from "@/lib/youtube";

export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  if (secret && auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const site = getSiteSettings();
  if (site.autoSyncEnabled === false) {
    return NextResponse.json({ ok: true, skipped: true, reason: "auto sync disabled" });
  }

  const playlistId = site.youtubePlaylistId
    ? extractPlaylistId(site.youtubePlaylistId) || site.youtubePlaylistId
    : null;
  const channelId = site.youtubeChannelId
    ? extractChannelId(site.youtubeChannelId) || site.youtubeChannelId
    : null;

  if (!playlistId && !(channelId && channelId.startsWith("UC"))) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: "Set youtubePlaylistId or youtubeChannelId in Site Settings",
    });
  }

  try {
    const videos =
      playlistId && playlistId.length > 5
        ? await fetchPlaylistVideos(playlistId)
        : await fetchChannelVideos(channelId!);

    const built = [];
    for (const [index, video] of videos.slice(0, 12).entries()) {
      const result = await projectFromVideoUrl(`https://www.youtube.com/watch?v=${video.id}`, {
        category: "films",
        featured: false,
        source: "youtube-sync",
        sortOrder: 30 + index,
      });
      if (result.ok) {
        result.project.title = video.title || result.project.title;
        result.project.synopsis = video.title;
        result.project.description = video.title;
        result.project.youtubeThumb = youtubeThumb(video.id);
        result.project.coverImage = result.project.youtubeThumb;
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
      added: result.added,
      skipped: result.skipped,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Sync failed" },
      { status: 502 },
    );
  }
}
