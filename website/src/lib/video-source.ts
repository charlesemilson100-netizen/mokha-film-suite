/** Resolve share links into browser-playable media URLs when possible. */

export function resolvePlayableUrl(raw?: string): string | null {
  if (!raw) return null;
  const url = raw.trim();
  if (!url) return null;

  if (/\.(mp4|webm|ogg|m3u8)(\?|$)/i.test(url)) return url;

  // Google Drive file
  const drive =
    url.match(/drive\.google\.com\/file\/d\/([^/]+)/) ||
    url.match(/[?&]id=([^&]+)/);
  if (/drive\.google\.com/.test(url) && drive?.[1]) {
    return `https://drive.google.com/uc?export=download&id=${drive[1]}`;
  }

  // Yandex Disk public share → direct download helper
  if (/disk\.yandex\./.test(url) || /yadi\.sk\//.test(url)) {
    return `https://getfile.dokpub.com/yandex/get/${encodeURIComponent(url)}`;
  }

  // Already a direct CDN / blob / R2 style URL
  if (/^https?:\/\//i.test(url)) return url;

  return null;
}

export function displayThumb(project: {
  customThumb?: string;
  coverImage: string;
  youtubeThumb?: string;
}) {
  return project.customThumb || project.coverImage || project.youtubeThumb || "";
}

export const THUMB_RULES = {
  minWidth: 640,
  maxWidth: 3840,
  preferredAspect: "16:9 horizontal",
  note: "Use a horizontal (widescreen) image. Ideal ~1280×720. Avoid vertical posters as main thumbs.",
};
