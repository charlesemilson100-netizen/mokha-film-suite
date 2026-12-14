"use client";

import { useState } from "react";
import type { SiteSettings } from "@/lib/types";

export function SettingsForm({ initial }: { initial: SiteSettings }) {
  const [settings, setSettings] = useState(initial);
  const [status, setStatus] = useState("");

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
    setStatus(res.ok ? "Saved. Redeploy or refresh to see public changes." : "Save failed");
  }

  return (
    <div className="space-y-6">
      <Panel title="Brand">
        <div className="grid md:grid-cols-2 gap-4">
          <Text label="Site name" value={settings.siteName} onChange={(v) => update("siteName", v)} />
          <Text label="Person name" value={settings.personName} onChange={(v) => update("personName", v)} />
          <Text label="Studio name" value={settings.studioName} onChange={(v) => update("studioName", v)} />
          <Text label="Location" value={settings.location} onChange={(v) => update("location", v)} />
          <Text
            label="Showreel YouTube ID"
            value={settings.showreelYoutubeId}
            onChange={(v) => update("showreelYoutubeId", v)}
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
        </div>
        <label className="block text-sm mt-4">
          <span className="text-[#969696]">Description</span>
          <textarea
            className="mt-1 w-full rounded border border-[#2c2c2c] bg-black px-3 py-2"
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
              onChange={(v) =>
                update("socials", { ...settings.socials, [key]: v })
              }
            />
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
            <span className="text-[#969696]">SEO description</span>
            <textarea
              className="mt-1 w-full rounded border border-[#2c2c2c] bg-black px-3 py-2"
              rows={3}
              value={settings.seo.description}
              onChange={(e) =>
                update("seo", { ...settings.seo, description: e.target.value })
              }
            />
          </label>
        </div>
      </Panel>

      <Panel title="Analytics">
        <div className="grid md:grid-cols-2 gap-4">
          <Text
            label="Google Analytics ID"
            value={settings.analytics.gaId}
            onChange={(v) => update("analytics", { ...settings.analytics, gaId: v })}
          />
          <Text
            label="Meta Pixel ID"
            value={settings.analytics.metaPixelId}
            onChange={(v) =>
              update("analytics", { ...settings.analytics, metaPixelId: v })
            }
          />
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

      <Panel title="Theme accents">
        <div className="grid md:grid-cols-3 gap-4">
          {(
            [
              ["champagne", "Champagne"],
              ["mocha", "Mocha"],
              ["adminBlue", "Admin blue"],
              ["adminRed", "Admin red"],
            ] as const
          ).map(([key, label]) => (
            <Text
              key={key}
              label={label}
              value={settings.theme[key]}
              onChange={(v) => update("theme", { ...settings.theme, [key]: v })}
            />
          ))}
        </div>
      </Panel>

      <button type="button" onClick={save} className="btn-admin">
        SAVE SETTINGS
      </button>
      {status && <p className="text-sm text-[#1e90ff] mt-2">{status}</p>}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="admin-panel rounded-lg overflow-hidden">
      <div className="section-rail px-5 py-3">
        <p className="text-xs tracking-[0.2em] uppercase text-[#969696]">{title}</p>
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
      <span className="text-[#969696]">{label}</span>
      <input
        className="mt-1 w-full rounded border border-[#2c2c2c] bg-black px-3 py-2"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
