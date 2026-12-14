import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthStatus } from "@/lib/admin-auth";
import { getAdminSession } from "@/lib/session";

const links = [
  { href: "/admin", label: "DASHBOARD" },
  { href: "/admin/projects", label: "PROJECTS" },
  { href: "/admin/settings", label: "SITE SETTINGS" },
  { href: "/admin/inquiries", label: "INQUIRIES" },
  { href: "/admin/services", label: "SERVICES" },
  { href: "/admin/security", label: "SECURITY" },
  { href: "/studio", label: "SANITY STUDIO" },
];

export async function AdminShell({ children }: { children: React.ReactNode }) {
  const session = await getAdminSession();
  if (!session.isAdmin) redirect("/admin/login");

  const auth = await getAuthStatus();
  if (
    session.credentialVersion &&
    auth.credentialVersion &&
    session.credentialVersion !== auth.credentialVersion
  ) {
    session.destroy();
    redirect("/admin/login");
  }

  return (
    <div className="admin-shell min-h-screen grid lg:grid-cols-[240px_1fr]">
      <aside className="border-r border-[#2c2c2c] bg-[#0e0e0e] p-4 flex flex-col">
        <div className="flex items-center gap-2 mb-8">
          <span className="h-8 w-8 rounded bg-[#1e90ff] inline-flex items-center justify-center font-bold text-sm text-white">
            RE
          </span>
          <div>
            <p className="font-display uppercase tracking-wider text-sm">Mr RE</p>
            <p className="text-[10px] text-[#969696] uppercase tracking-widest">Control Panel</p>
          </div>
        </div>
        <nav className="space-y-1 flex-1">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="block rounded px-3 py-2 text-xs tracking-[0.14em] text-[#cfcfcf] hover:bg-[#1a1a1a] hover:text-white"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="mt-6 admin-panel rounded-lg p-3 text-[10px] text-[#969696] space-y-1">
          <p className="uppercase tracking-[0.14em] text-[#1e90ff]">Session</p>
          <p>User: {session.username || auth.username}</p>
          {auth.usingDefaultEnvPassword ? (
            <p className="text-[#e53935]">Default password active — change in Security</p>
          ) : (
            <p>Auth: {auth.source}</p>
          )}
        </div>

        <form
          action={async () => {
            "use server";
            const session = await getAdminSession();
            session.destroy();
            redirect("/admin/login");
          }}
          className="mt-4"
        >
          <button type="submit" className="btn-admin-danger w-full">
            Log out
          </button>
        </form>
        <Link href="/en" className="block mt-4 text-xs text-[#1e90ff]">
          ← View public site
        </Link>
      </aside>
      <div className="p-4 md:p-8 bg-[#0b0b0b]">{children}</div>
    </div>
  );
}
