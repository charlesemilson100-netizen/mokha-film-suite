import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { getProjects } from "@/lib/content";

export default async function AdminProjectsPage() {
  const projects = getProjects();

  return (
    <AdminShell>
      <div className="section-rail -mx-4 md:-mx-8 px-4 md:px-8 mb-6">
        <div className="py-3 flex items-center justify-between gap-3">
          <p className="text-xs tracking-[0.25em] uppercase text-[#969696]">Projects</p>
          <Link href="/studio" className="btn-admin">
            ADD / EDIT IN SANITY
          </Link>
        </div>
      </div>
      <h1 className="font-display text-3xl uppercase tracking-wide">Portfolio library</h1>
      <p className="text-sm text-[#969696] mt-2 max-w-2xl">
        Seed projects ship in-repo for immediate preview. Paste YouTube/Vimeo IDs and manage
        full CRUD in Sanity Studio when connected — or edit{" "}
        <code className="text-[#1e90ff]">src/content/projects.ts</code>.
      </p>

      <div className="mt-8 admin-panel rounded-lg overflow-hidden">
        <div className="grid grid-cols-[1fr_120px_100px_90px] gap-3 px-4 py-3 text-[10px] tracking-[0.18em] uppercase text-[#969696] border-b border-[#2c2c2c]">
          <span>Title</span>
          <span>Category</span>
          <span>Status</span>
          <span>Action</span>
        </div>
        {projects.map((project) => (
          <div
            key={project.id}
            className="grid grid-cols-[1fr_120px_100px_90px] gap-3 items-center px-4 py-3 border-b border-[#2c2c2c] text-sm"
          >
            <div className="flex items-center gap-3 min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={project.coverImage}
                alt=""
                className="h-10 w-16 object-cover rounded border border-[#2c2c2c]"
              />
              <div className="min-w-0">
                <p className="font-display uppercase tracking-wide truncate">{project.title}</p>
                <p className="text-xs text-[#969696]">
                  {project.youtubeId || project.vimeoId
                    ? "Embed ready"
                    : "Add YouTube/Vimeo ID"}
                  {project.featured ? " · Featured" : ""}
                </p>
              </div>
            </div>
            <span className="text-xs text-[#969696]">{project.category}</span>
            <span className="text-xs uppercase text-[#1e90ff]">{project.status}</span>
            <Link href={`/en/portfolio/${project.slug}`} className="btn-admin-danger text-center">
              OPEN
            </Link>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}
