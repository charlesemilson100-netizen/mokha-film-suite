"use client";

import { useState } from "react";
import type { SiteSettings } from "@/lib/types";

export function SettingsForm({ initial }: { initial: SiteSettings }) {
  const [settings, setSettings] = useState(initial);
  const [status, setStatus] = useState("");
  const [uploading, setUploading] = useState("");

  function update<K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  async function save() {
    setStatus("Saving…");
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    setStatus(res.ok ? "Saved. Refresh the public site to see changes." : "Save failed");
  }

  async function upload(kind: "logo" | "portrait" | "hero", file: File | null) {
    if (!file) return;
    setUploading(kind);
    const body = new FormData();
    body.append("file", file);
    body.append("kind", "image");
    const res = await fetch("/api/admin/media", { method: "POST", body });
    const data = await res.json();
    setUploading("");
    if (!res.ok) {
      setStatus(data.error || "Upload failed");
      return;
    }
    if (kind === "logo") update("logoUrl", data.url);
    if (kind === "portrait") update("portraitUrl", data.url);
    if (kind === "hero") update("heroPoster", data.url);
    setStatus(data.note ? `Uploaded. ${data.note}` : "Uploaded — click Save settings.");
  }

  return (
    <div className="space-y-6">
      <Panel title="Brand & logo">
        <div className="grid md:grid-cols-2 gap-4">
          <Text label="Site name" value={settings.siteName} onChange={(v) => update("siteName", v)} />
          <Text label="Person name" value={settings.personName} onChange={(v) => update("personName", v)} />
          <Text label="Studio name" value={settings.studioName} onChange={(v) => update("studioName", v)} />
          <Text label="Location" value={settings.location} onChange={(v) => update("location", v)} />
          <Text
            label="Logo URL"
            value={settings.logoUrl || ""}
            onChange={(v) => update("logoUrl", v)}
          />
          <Text
            label="Portrait / about photo URL"
            value={settings.portraitUrl || ""}
            onChange={(v) => update("portraitUrl", v)}
          />
        </div>
        <div className="mt-4 grid sm:grid-cols-3 gap-3">
          <Upload label={uploading === "logo" ? "Uploading…" : "Upload logo"} onFile={(f) => upload("logo", f)} />
          <Upload
            label={uploading === "portrait" ? "Uploading…" : "Upload portrait"}
            onFile={(f) => upload("portrait", f)}
          />
          <Upload
            label={uploading === "hero" ? "Uploading…" : "Upload hero poster"}
            onFile={(f) => upload("hero", f)}
          />
        </div>
        {settings.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={settings.logoUrl} alt="" className="mt-4 h-12 object-contain" />
        ) : null}
      </Panel>

      <Panel title="Showreel & YouTube auto sync">
        <div className="grid md:grid-cols-2 gap-4">
          <Text
            label="Showreel YouTube ID (fallback)"
            value={settings.showreelYoutubeId}
            onChange={(v) => update("showreelYoutubeId", v)}
          />
          <Text
            label="Showreel direct video URL (mp4 / Yandex / Drive — preferred)"
            value={settings.showreelVideoUrl || ""}
            onChange={(v) => update("showreelVideoUrl", v)}
          />
          <Text
            label="Hero poster URL"
            value={settings.heroPoster}
            onChange={(v) => update("heroPoster", v)}
          />
          <Text
            label="YouTube channel ID (UC…) for auto sync"
            value={settings.youtubeChannelId || ""}
            onChange={(v) => update("youtubeChannelId", v)}
          />
          <Text
            label="YouTube playlist ID for auto sync"
            value={settings.youtubePlaylistId || ""}
            onChange={(v) => update("youtubePlaylistId", v)}
          />
          <label className="flex items-center gap-2 text-sm mt-6">
            <input
              type="checkbox"
              checked={settings.autoSyncEnabled !== false}
              onChange={(e) => update("autoSyncEnabled", e.target.checked)}
            />
            Auto-import new YouTube uploads every 15 minutes
          </label>
        </div>
        <label className="block text-sm mt-4">
          <span className="text-soft-gray">Description</span>
          <textarea
            className="mt-1 w-full rounded-[10px] border border-border bg-black/40 px-3 py-2"
            rows={3}
            value={settings.description}
            onChange={(e) => update("description", e.target.value)}
          />
        </label>
      </Panel>

      <Panel title="Contact & social">
        <div className="grid md:grid-cols-2 gap-4">
          {(
            [
              ["youtube", "YouTube"],
              ["instagram", "Instagram"],
              ["photographySite", "Photography site"],
              ["whatsapp", "WhatsApp URL"],
              ["telegram", "Telegram URL"],
              ["email", "Email"],
              ["phone", "Phone"],
            ] as const
          ).map(([key, label]) => (
            <Text
              key={key}
              label={label}
              value={settings.socials[key]}
              onChange={(v) => update("socials", { ...settings.socials, [key]: v })}
            />
          ))}
        </div>
      </Panel>

      <Panel title="Theme colors (COD blue / white / dark gray)">
        <p className="text-sm text-soft-gray mb-4">
          Default palette is ~70% light-blue energy, white accents, dark gray frames. Change any
          color below.
        </p>
        <div className="grid md:grid-cols-3 gap-4">
          {(
            [
              ["accent", "Main light blue"],
              ["accentSoft", "Soft light blue / white-blue"],
              ["champagne", "Highlight (maps to accent)"],
              ["warmWhite", "White text"],
              ["deepBlack", "Background black"],
              ["charcoal", "Dark gray panels"],
              ["softGray", "Muted gray text"],
              ["adminBlue", "Admin blue"],
              ["adminRed", "Admin red"],
              ["mocha", "Secondary cool tone"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block text-sm">
              <span className="text-soft-gray flex items-center gap-2">
                {label}
                <span
                  className="inline-block h-3 w-3 rounded-full border border-white/20"
                  style={{ background: settings.theme[key] }}
                />
              </span>
              <input
                className="mt-1 w-full rounded-[10px] border border-border bg-black/40 px-3 py-2 font-mono text-xs"
                value={settings.theme[key]}
                onChange={(e) => update("theme", { ...settings.theme, [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
      </Panel>

      <Panel title="SEO">
        <div className="grid gap-4">
          <Text
            label="SEO title"
            value={settings.seo.title}
            onChange={(v) => update("seo", { ...settings.seo, title: v })}
          />
          <label className="block text-sm">
            <span className="text-soft-gray">SEO description</span>
            <textarea
              className="mt-1 w-full rounded-[10px] border border-border bg-black/40 px-3 py-2"
              rows={3}
              value={settings.seo.description}
              onChange={(e) => update("seo", { ...settings.seo, description: e.target.value })}
            />
          </label>
        </div>
      </Panel>

      <Panel title="Homepage sections">
        <div className="grid sm:grid-cols-2 gap-3">
          {Object.entries(settings.sectionVisibility).map(([key, value]) => (
            <label key={key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={value}
                onChange={(e) =>
                  update("sectionVisibility", {
                    ...settings.sectionVisibility,
                    [key]: e.target.checked,
                  })
                }
              />
              <span className="capitalize">{key.replace(/([A-Z])/g, " $1")}</span>
            </label>
          ))}
        </div>
      </Panel>

      <button type="button" onClick={save} className="btn-admin">
        Save settings
      </button>
      {status && <p className="text-sm text-admin-blue mt-2">{status}</p>}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="admin-panel overflow-hidden">
      <div className="section-rail px-5 py-3">
        <p className="text-xs tracking-[0.16em] text-soft-gray">{title}</p>
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Text({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block text-sm">
      <span className="text-soft-gray">{label}</span>
      <input
        className="mt-1 w-full rounded-[10px] border border-border bg-black/40 px-3 py-2"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function Upload({ label, onFile }: { label: string; onFile: (f: File | null) => void }) {
  return (
    <label className="btn-ghost text-center cursor-pointer text-sm">
      {label}
      <input
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => onFile(e.target.files?.[0] || null)}
      />
    </label>
  );
}
