import { AdminShell } from "@/components/admin/AdminShell";
import { getServices } from "@/lib/content";

export default async function AdminServicesPage() {
  const services = getServices();

  return (
    <AdminShell>
      <div className="section-rail -mx-4 md:-mx-8 px-4 md:px-8 mb-6">
        <div className="py-3 flex items-center justify-between">
          <p className="text-xs tracking-[0.25em] uppercase text-[#969696]">Services</p>
          <a href="/studio" className="btn-admin">
            EDIT IN SANITY
          </a>
        </div>
      </div>
      <h1 className="font-display text-3xl uppercase tracking-wide">Service catalog</h1>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {services.map((service) => (
          <article key={service.id} className="admin-panel rounded-lg p-5">
            <h2 className="font-display uppercase tracking-wide">{service.title}</h2>
            <p className="text-sm text-[#969696] mt-2">{service.summary}</p>
            <p className="text-xs text-[#1e90ff] mt-3">{service.items.length} items</p>
          </article>
        ))}
      </div>
    </AdminShell>
  );
}
