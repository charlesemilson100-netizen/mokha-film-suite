import type { Project, ProjectCategory } from "@/lib/types";

const YT_ID =
  /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]{11})/;

const VIMEO_ID = /(?:vimeo\.com\/(?:video\/)?|player\.vimeo\.com\/video\/)(\d+)/;

export function extractYoutubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(YT_ID);
  return match?.[1] || null;
}

export function extractVimeoId(input: string): string | null {
  const trimmed = input.trim();
  if (/^\d+$/.test(trimmed)) return trimmed;
  const match = trimmed.match(VIMEO_ID);
  return match?.[1] || null;
}

export function youtubeThumb(id: string) {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export function slugifyTitle(title: string) {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 64) || `video-${Date.now()}`;
}

export async function fetchYoutubeMeta(videoId: string): Promise<{
  title: string;
  author: string;
  thumbnail: string;
} | null> {
  try {
    const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${videoId}`,
    )}&format=json`;
    const res = await fetch(url, { next: { revalidate: 0 } });
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
    return {
      title: data.title || `YouTube ${videoId}`,
      author: data.author_name || "",
      thumbnail: data.thumbnail_url || youtubeThumb(videoId),
    };
  } catch {
    return null;
  }
}

export type ImportLineResult =
  | { ok: true; project: Project }
  | { ok: false; line: string; error: string };

export async function projectFromVideoUrl(
  line: string,
  opts: {
    category?: ProjectCategory;
    featured?: boolean;
    source?: Project["source"];
    sortOrder?: number;
  } = {},
): Promise<ImportLineResult> {
  const youtubeId = extractYoutubeId(line);
  const vimeoId = youtubeId ? null : extractVimeoId(line);

  if (!youtubeId && !vimeoId) {
    return { ok: false, line, error: "Not a YouTube or Vimeo URL/ID" };
  }

  let title = youtubeId ? `YouTube ${youtubeId}` : `Vimeo ${vimeoId}`;
  let coverImage = youtubeId
    ? youtubeThumb(youtubeId)
    : "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1200&q=80";

  if (youtubeId) {
    const meta = await fetchYoutubeMeta(youtubeId);
    if (meta) {
      title = meta.title;
      coverImage = meta.thumbnail || coverImage;
    }
  }

  const slugBase = slugifyTitle(title);
  const id = `custom-${youtubeId || vimeoId}-${Date.now().toString(36)}`;

  const project: Project = {
    id,
    slug: `${slugBase}-${(youtubeId || vimeoId || "").slice(0, 6)}`,
    title,
    category: opts.category || "films",
    year: new Date().getFullYear(),
    role: "Director",
    status: "published",
    featured: Boolean(opts.featured),
    sortOrder: opts.sortOrder ?? 100,
    coverImage,
    youtubeThumb: youtubeId ? youtubeThumb(youtubeId) : undefined,
    youtubeId: youtubeId || undefined,
    vimeoId: vimeoId || undefined,
    aspect: "horizontal",
    synopsis: title,
    description: title,
    tools: [],
    source: opts.source || "manual",
  };

  return { ok: true, project };
}

/** Public YouTube playlist RSS — no API key required. */
export async function fetchPlaylistVideos(playlistId: string): Promise<
  { id: string; title: string; published: string }[]
> {
  const feed = `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`;
  const res = await fetch(feed, { next: { revalidate: 0 } });
  if (!res.ok) throw new Error("Could not read playlist feed. Check the playlist ID / privacy.");
  const xml = await res.text();
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
  return entries
    .map((entry) => {
      const block = entry[1];
      const id = block.match(/yt:videoId>([^<]+)</)?.[1] || "";
      const title = block.match(/<title>([^<]+)</)?.[1] || id;
      const published = block.match(/<published>([^<]+)</)?.[1] || "";
      return { id, title, published };
    })
    .filter((v) => v.id);
}

export async function fetchChannelVideos(channelId: string): Promise<
  { id: string; title: string; published: string }[]
> {
  const feed = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
  const res = await fetch(feed, { next: { revalidate: 0 } });
  if (!res.ok) throw new Error("Could not read channel feed. Use a channel ID (starts with UC…).");
  const xml = await res.text();
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
  return entries
    .map((entry) => {
      const block = entry[1];
      const id = block.match(/yt:videoId>([^<]+)</)?.[1] || "";
      const title = block.match(/<title>([^<]+)</)?.[1] || id;
      const published = block.match(/<published>([^<]+)</)?.[1] || "";
      return { id, title, published };
    })
    .filter((v) => v.id);
}

export function extractPlaylistId(input: string): string | null {
  const trimmed = input.trim();
  if (/^PL[\w-]{10,}$/i.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    return url.searchParams.get("list");
  } catch {
    return null;
  }
}

export function extractChannelId(input: string): string | null {
  const trimmed = input.trim();
  if (/^UC[\w-]{20,}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/channel\/(UC[\w-]{20,})/);
  return match?.[1] || null;
}
