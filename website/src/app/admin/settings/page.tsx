import { AdminShell } from "@/components/admin/AdminShell";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { getSiteSettings } from "@/lib/content";

export default async function AdminSettingsPage() {
  const settings = getSiteSettings();

  return (
    <AdminShell>
      <div className="section-rail -mx-4 md:-mx-8 px-4 md:px-8 mb-6">
        <div className="py-3">
          <p className="text-xs tracking-[0.25em] uppercase text-[#969696]">Site Settings</p>
        </div>
      </div>
      <h1 className="font-display text-3xl uppercase tracking-wide">Customize everything</h1>
      <p className="text-sm text-[#969696] mt-2 max-w-2xl">
        Brand, contact channels, SEO, analytics IDs, homepage section visibility and theme
        accents. Saves to a local override file in this environment; connect Sanity for
        durable cloud edits on Vercel.
      </p>
      <div className="mt-8">
        <SettingsForm initial={settings} />
      </div>
    </AdminShell>
  );
}
