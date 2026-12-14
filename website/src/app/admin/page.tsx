import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { getProjects, getServices, getSiteSettings } from "@/lib/content";
import { promises as fs } from "fs";
import path from "path";

async function getInquiryCount() {
  try {
    const raw = await fs.readFile(
      path.join(process.cwd(), "src/content/inquiries.json"),
      "utf8",
    );
    return (JSON.parse(raw) as unknown[]).length;
  } catch {
    return 0;
  }
}

export default async function AdminDashboardPage() {
  const site = getSiteSettings();
  const projects = getProjects();
  const services = getServices();
  const inquiryCount = await getInquiryCount();

  return (
    <AdminShell>
      <div className="section-rail -mx-4 md:-mx-8 px-4 md:px-8 mb-6">
        <div className="py-3 flex items-center justify-between">
          <p className="text-xs tracking-[0.25em] uppercase text-[#969696]">Dashboard</p>
          <Link href="/en" className="btn-admin">
            OPEN SITE
          </Link>
        </div>
      </div>

      <h1 className="font-display text-3xl uppercase tracking-wide">
        Welcome, {site.personName}
      </h1>
      <p className="text-[#969696] text-sm mt-2 max-w-2xl">
        Video Copilot–style control panel for Mr RE. Manage portfolio, contact channels, SEO,
        analytics IDs and homepage sections. Connect Sanity for cloud persistence on Vercel.
      </p>

      <div className="mt-8 grid gap-4 md:grid-cols-4">
        {[
          ["Projects", String(projects.length), "/admin/projects"],
          ["Services", String(services.length), "/admin/services"],
          ["Inquiries", String(inquiryCount), "/admin/inquiries"],
          ["Featured", String(projects.filter((p) => p.featured).length), "/admin/projects"],
        ].map(([label, value, href]) => (
          <Link key={label} href={href} className="admin-panel rounded-lg p-5 hover:border-[#1e90ff]/50">
            <p className="text-[10px] tracking-[0.2em] uppercase text-[#969696]">{label}</p>
            <p className="font-display text-4xl mt-2">{value}</p>
          </Link>
        ))}
      </div>

      <div className="mt-8 grid lg:grid-cols-2 gap-4">
        <div className="admin-panel rounded-lg p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display uppercase tracking-wide text-sm">Quick actions</h2>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/admin/settings" className="btn-admin">
              EDIT SETTINGS
            </Link>
            <Link href="/admin/projects" className="btn-admin">
              MANAGE PROJECTS
            </Link>
            <Link href="/admin/security" className="btn-admin">
              SECURITY / PASSWORD
            </Link>
            <Link href="/admin/inquiries" className="btn-admin-danger">
              VIEW INQUIRIES
            </Link>
            <Link href="/studio" className="btn-admin">
              SANITY CMS
            </Link>
          </div>
        </div>
        <div className="admin-panel rounded-lg p-5">
          <h2 className="font-display uppercase tracking-wide text-sm">Site health</h2>
          <ul className="mt-4 space-y-2 text-sm text-[#cfcfcf]">
            <li>SEO title: {site.seo.title ? "Configured" : "Missing"}</li>
            <li>Analytics GA: {site.analytics.gaId || "Not set"}</li>
            <li>WhatsApp: {site.socials.whatsapp || "Add in settings"}</li>
            <li>Showreel YouTube: {site.showreelYoutubeId || "Add in settings"}</li>
            <li>
              Sanity project:{" "}
              {process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || "Not connected (local content active)"}
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-8 admin-panel rounded-lg overflow-hidden">
        <div className="section-rail px-5 py-3">
          <p className="text-xs tracking-[0.2em] uppercase text-[#969696]">Latest projects</p>
        </div>
        <div className="divide-y divide-[#2c2c2c]">
          {projects.slice(0, 6).map((project) => (
            <div key={project.id} className="flex items-center gap-4 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={project.coverImage}
                alt=""
                className="h-14 w-24 object-cover rounded border border-[#2c2c2c]"
              />
              <div className="flex-1 min-w-0">
                <p className="font-display uppercase tracking-wide text-sm truncate">
                  {project.title}
                </p>
                <p className="text-xs text-[#969696]">
                  {project.category} · {project.status} · {project.year}
                </p>
              </div>
              <Link href={`/en/portfolio/${project.slug}`} className="btn-admin">
                VIEW
              </Link>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
