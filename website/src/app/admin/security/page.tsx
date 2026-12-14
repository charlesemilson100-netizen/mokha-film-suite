import { AdminShell } from "@/components/admin/AdminShell";
import { SecurityForm } from "@/components/admin/SecurityForm";

export default function AdminSecurityPage() {
  return (
    <AdminShell>
      <div className="section-rail -mx-4 md:-mx-8 px-4 md:px-8 mb-6">
        <div className="py-3">
          <p className="text-xs tracking-[0.25em] uppercase text-[#969696]">Security</p>
        </div>
      </div>
      <h1 className="font-display text-3xl uppercase tracking-wide">Login & access</h1>
      <p className="text-sm text-[#969696] mt-2 max-w-2xl">
        Change your admin username and password here. After saving, you will be signed out and
        must log in with the new credentials.
      </p>
      <div className="mt-8">
        <SecurityForm />
      </div>
    </AdminShell>
  );
}
