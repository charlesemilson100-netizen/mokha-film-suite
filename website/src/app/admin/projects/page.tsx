import { AdminShell } from "@/components/admin/AdminShell";
import { VideoLibraryManager } from "@/components/admin/VideoLibraryManager";

export default function AdminProjectsPage() {
  return (
    <AdminShell>
      <div className="section-rail -mx-4 md:-mx-8 px-4 md:px-8 mb-6">
        <div className="py-3">
          <p className="text-xs tracking-[0.18em] text-soft-gray">Video showcase</p>
        </div>
      </div>
      <h1 className="font-display text-3xl tracking-tight font-semibold">Portfolio videos</h1>
      <p className="text-sm text-soft-gray mt-2 max-w-2xl">
        Add videos one by one, paste a bulk list, or auto-sync from a YouTube playlist / channel.
        Sanity Studio remains available for full structured CMS editing.
      </p>
      <div className="mt-8">
        <VideoLibraryManager />
      </div>
    </AdminShell>
  );
}
