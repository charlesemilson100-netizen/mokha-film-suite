"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Project, ProjectCategory } from "@/lib/types";

type Tab = "manual" | "bulk" | "auto";

const categories: ProjectCategory[] = [
  "films",
  "commercials",
  "music-videos",
  "real-estate",
  "ai-productions",
  "photography",
  "social-media",
  "motion-graphics",
  "behind-the-scenes",
];

export function VideoLibraryManager() {
  const [tab, setTab] = useState<Tab>("manual");
  const [projects, setProjects] = useState<Project[]>([]);
  const [meta, setMeta] = useState<{
    customCount: number;
    hiddenCount: number;
    updatedAt: string | null;
    vercelEphemeral: boolean;
    backend?: "blob" | "filesystem";
  } | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ProjectCategory>("films");
  const [featured, setFeatured] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [playlist, setPlaylist] = useState("");
  const [channel, setChannel] = useState("");
  const [limit, setLimit] = useState(12);
  const [editId, setEditId] = useState<string | null>(null);
  const [editVideoUrl, setEditVideoUrl] = useState("");
  const [editThumb, setEditThumb] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/projects");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to load projects");
      return;
    }
    setProjects(data.projects || []);
    setMeta(data.storeMeta || null);
  }, []);

  useEffect(() => {
    load().catch(() => setError("Failed to load projects"));
  }, [load]);

  async function run(action: () => Promise<Response>) {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const res = await action();
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Request failed");
        return;
      }
      setStatus(
        [
          data.added != null ? `Added ${data.added}` : null,
          data.imported != null ? `Imported ${data.imported}` : null,
          data.skipped ? `skipped ${data.skipped}` : null,
          data.errors?.length ? `${data.errors.length} line error(s)` : null,
          data.note || null,
        ]
          .filter(Boolean)
          .join(" · "),
      );
      setUrl("");
      setTitle("");
      setBulkText("");
      await load();
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  async function removeProject(id: string) {
    if (!confirm("Remove this video from the showcase?")) return;
    await run(() =>
      fetch("/api/admin/projects", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      }),
    );
  }

  async function saveEdit(id: string) {
    await run(() =>
      fetch("/api/admin/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          videoUrl: editVideoUrl,
          customThumb: editThumb || undefined,
          coverImage: editThumb || undefined,
        }),
      }),
    );
    setEditId(null);
  }

  async function uploadThumb(id: string, file: File | null) {
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    body.append("kind", "image");
    const res = await fetch("/api/admin/media", { method: "POST", body });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Thumb upload failed");
      return;
    }
    setEditThumb(data.url);
    setStatus(
      "Custom horizontal thumbnail ready — Save edit. Prefer ~1280×720 (16:9).",
    );
    void id;
  }

  return (
    <div className="space-y-6">
      {meta?.backend === "blob" ? (
        <p className="text-sm text-champagne/90 border border-border rounded-[14px] p-4 bg-champagne/5">
          Storage: Vercel Blob (durable). Auto-sync and edits persist across redeploys.
        </p>
      ) : meta?.vercelEphemeral ? (
        <p className="text-sm text-admin-red border border-admin-red/40 rounded-[14px] p-4">
          Storage is still filesystem-only on this deployment. Set{" "}
          <code>BLOB_READ_WRITE_TOKEN</code> and redeploy so auto-sync can write.
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["manual", "Add one"],
            ["bulk", "Bulk paste"],
            ["auto", "Auto sync"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={tab === id ? "chip chip-active" : "chip"}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "manual" && (
        <form
          className="admin-panel p-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() =>
              fetch("/api/admin/projects", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  mode: "manual",
                  url,
                  title,
                  category,
                  featured,
                }),
              }),
            );
          }}
        >
          <p className="text-sm text-soft-gray">
            Paste a YouTube or Vimeo link. Title and thumbnail are fetched automatically when possible.
          </p>
          <label className="block text-sm">
            <span className="text-soft-gray">Video URL</span>
            <input
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=…"
              className="mt-1 w-full rounded-[10px] border border-border bg-black/40 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="text-soft-gray">Title override (optional)</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-[10px] border border-border bg-black/40 px-3 py-2"
            />
          </label>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block text-sm">
              <span className="text-soft-gray">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProjectCategory)}
                className="mt-1 w-full rounded-[10px] border border-border bg-black/40 px-3 py-2"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm mt-6">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
              />
              Feature on homepage
            </label>
          </div>
          <button type="submit" className="btn-admin" disabled={busy}>
            {busy ? "Saving…" : "Add to showcase"}
          </button>
        </form>
      )}

      {tab === "bulk" && (
        <form
          className="admin-panel p-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() =>
              fetch("/api/admin/projects", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ mode: "bulk", urls: bulkText, category }),
              }),
            );
          }}
        >
          <p className="text-sm text-soft-gray">
            Paste many YouTube/Vimeo links — one per line (or comma-separated).
          </p>
          <textarea
            required
            rows={8}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={"https://youtu.be/…\nhttps://www.youtube.com/watch?v=…"}
            className="w-full rounded-[10px] border border-border bg-black/40 px-3 py-2 font-mono text-sm"
          />
          <label className="block text-sm max-w-xs">
            <span className="text-soft-gray">Default category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ProjectCategory)}
              className="mt-1 w-full rounded-[10px] border border-border bg-black/40 px-3 py-2"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn-admin" disabled={busy}>
            {busy ? "Importing…" : "Import all"}
          </button>
        </form>
      )}

      {tab === "auto" && (
        <form
          className="admin-panel p-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() =>
              fetch("/api/admin/projects/sync", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ playlist, channel, category, limit }),
              }),
            );
          }}
        >
          <p className="text-sm text-soft-gray">
            Automatically pull recent uploads from a public YouTube playlist or channel (RSS — no
            API key). Prefer an uploads playlist for best results. Official YouTube view counts sync
            when <code className="text-champagne">YOUTUBE_API_KEY</code> is set on Vercel.
          </p>
          <button
            type="button"
            className="btn-admin"
            disabled={busy}
            onClick={() =>
              run(() =>
                fetch("/api/admin/projects/sync", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ refreshThumbs: true }),
                }),
              )
            }
          >
            {busy ? "Working…" : "Refresh YouTube thumbnails (+ views if API key)"}
          </button>
          <label className="block text-sm">
            <span className="text-soft-gray">Playlist URL or ID</span>
            <input
              value={playlist}
              onChange={(e) => setPlaylist(e.target.value)}
              placeholder="https://www.youtube.com/playlist?list=PL…"
              className="mt-1 w-full rounded-[10px] border border-border bg-black/40 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="text-soft-gray">Or channel ID (UC…)</span>
            <input
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              placeholder="UCxxxxxxxx"
              className="mt-1 w-full rounded-[10px] border border-border bg-black/40 px-3 py-2"
            />
          </label>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block text-sm">
              <span className="text-soft-gray">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProjectCategory)}
                className="mt-1 w-full rounded-[10px] border border-border bg-black/40 px-3 py-2"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-soft-gray">Max videos</span>
              <input
                type="number"
                min={1}
                max={30}
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="mt-1 w-full rounded-[10px] border border-border bg-black/40 px-3 py-2"
              />
            </label>
          </div>
          <button type="submit" className="btn-admin" disabled={busy}>
            {busy ? "Syncing…" : "Sync from YouTube"}
          </button>
        </form>
      )}

      {error ? <p className="text-sm text-admin-red">{error}</p> : null}
      {status ? <p className="text-sm text-admin-blue">{status}</p> : null}

      <section className="admin-panel overflow-hidden">
        <div className="px-5 py-3 border-b border-border flex items-center justify-between gap-3">
          <p className="text-sm text-soft-gray">
            Showcase library · {projects.length} items
            {meta?.updatedAt ? ` · updated ${new Date(meta.updatedAt).toLocaleString()}` : ""}
          </p>
          <Link href="/studio" className="btn-admin">
            Open Sanity Studio
          </Link>
        </div>
        <div className="divide-y divide-white/5">
          {projects.map((project) => (
            <div key={project.id} className="px-5 py-3 space-y-3">
              <div className="flex items-center gap-3 justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={project.customThumb || project.coverImage}
                    alt=""
                    className="h-12 w-20 object-cover rounded-[10px] border border-border"
                  />
                  <div className="min-w-0">
                    <p className="font-medium truncate">{project.title}</p>
                    <p className="text-xs text-soft-gray">
                      {project.category} · {project.source || "seed"}
                      {project.videoUrl ? " · direct play" : ""}
                      {project.youtubeId ? ` · YT ${project.youtubeId}` : ""}
                      {project.customThumb ? " · custom thumb" : ""}
                      {project.featured ? " · featured" : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    className="btn-ghost text-xs py-2 px-3"
                    onClick={() => {
                      setEditId(editId === project.id ? null : project.id);
                      setEditVideoUrl(project.videoUrl || "");
                      setEditThumb(project.customThumb || "");
                    }}
                  >
                    Edit
                  </button>
                  <Link
                    href={`/en/portfolio/${project.slug}`}
                    className="btn-ghost text-xs py-2 px-3"
                  >
                    View
                  </Link>
                  <button
                    type="button"
                    className="btn-admin-danger"
                    onClick={() => removeProject(project.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>

              {editId === project.id ? (
                <div className="rounded-[12px] border border-border bg-black/30 p-4 space-y-3">
                  <p className="text-xs text-soft-gray">
                    Direct video URL avoids YouTube sign-in. Custom thumb can differ from YouTube —
                    use horizontal 16:9 (~1280×720).
                  </p>
                  <label className="block text-sm">
                    <span className="text-soft-gray">Direct video (mp4 / Yandex / Drive)</span>
                    <input
                      value={editVideoUrl}
                      onChange={(e) => setEditVideoUrl(e.target.value)}
                      className="mt-1 w-full rounded-[10px] border border-border bg-black/40 px-3 py-2"
                      placeholder="https://…/film.mp4 or Yandex share link"
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="text-soft-gray">Custom thumbnail URL</span>
                    <input
                      value={editThumb}
                      onChange={(e) => setEditThumb(e.target.value)}
                      className="mt-1 w-full rounded-[10px] border border-border bg-black/40 px-3 py-2"
                      placeholder="https://…/thumb.jpg"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <label className="btn-ghost text-xs py-2 px-3 cursor-pointer">
                      Upload thumb
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => uploadThumb(project.id, e.target.files?.[0] || null)}
                      />
                    </label>
                    <button
                      type="button"
                      className="btn-admin"
                      disabled={busy}
                      onClick={() => saveEdit(project.id)}
                    >
                      Save edit
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
