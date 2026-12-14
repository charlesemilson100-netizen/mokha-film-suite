import { promises as fs } from "fs";
import path from "path";
import { AdminShell } from "@/components/admin/AdminShell";
import type { Inquiry } from "@/lib/types";

async function loadInquiries(): Promise<Inquiry[]> {
  try {
    const raw = await fs.readFile(
      path.join(process.cwd(), "src/content/inquiries.json"),
      "utf8",
    );
    return JSON.parse(raw) as Inquiry[];
  } catch {
    return [];
  }
}

export default async function AdminInquiriesPage() {
  const inquiries = await loadInquiries();

  return (
    <AdminShell>
      <div className="section-rail -mx-4 md:-mx-8 px-4 md:px-8 mb-6">
        <div className="py-3">
          <p className="text-xs tracking-[0.25em] uppercase text-[#969696]">Inquiries</p>
        </div>
      </div>
      <h1 className="font-display text-3xl uppercase tracking-wide">Client inbox</h1>
      <p className="text-sm text-[#969696] mt-2">
        New project requests from the contact form. On Vercel serverless, file writes may not
        persist — connect Sanity inquiry documents or an email webhook for production.
      </p>

      <div className="mt-8 space-y-4">
        {inquiries.length === 0 && (
          <div className="admin-panel rounded-lg p-6 text-sm text-[#969696]">
            No inquiries yet.
          </div>
        )}
        {inquiries.map((item) => (
          <article key={item.id} className="admin-panel rounded-lg p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display uppercase tracking-wide">{item.fullName}</h2>
                <p className="text-xs text-[#969696] mt-1">
                  {item.email} · {item.serviceType} · {item.status}
                </p>
              </div>
              <span className="btn-admin">{item.preferredContact}</span>
            </div>
            <p className="text-sm mt-4 text-[#cfcfcf] whitespace-pre-wrap">
              {item.projectDescription}
            </p>
            <p className="text-[10px] text-[#969696] mt-3 uppercase tracking-wider">
              {new Date(item.createdAt).toLocaleString()}
            </p>
          </article>
        ))}
      </div>
    </AdminShell>
  );
}
