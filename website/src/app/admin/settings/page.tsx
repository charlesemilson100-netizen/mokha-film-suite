import { AdminShell } from "@/components/admin/AdminShell";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { durableBackend } from "@/lib/durable-json";
import { getSiteSettingsAsync } from "@/lib/content-server";

export default async function AdminSettingsPage() {
  const settings = await getSiteSettingsAsync();
  const backend = durableBackend();

  return (
    <AdminShell>
      <div className="section-rail -mx-4 md:-mx-8 px-4 md:px-8 mb-6">
        <div className="py-3">
          <p className="text-xs tracking-[0.16em] text-soft-gray">Site Settings</p>
        </div>
      </div>
      <h1 className="font-display text-3xl font-semibold tracking-tight">Customize everything</h1>
      <p className="text-sm text-soft-gray mt-2 max-w-2xl">
        Brand, contact channels, SEO, analytics, homepage sections and theme colors. Storage:{" "}
        {backend === "blob" ? "Vercel Blob (durable on this deploy)" : "local filesystem"}.
      </p>
      <div className="mt-8">
        <SettingsForm initial={settings} />
      </div>
    </AdminShell>
  );
}
