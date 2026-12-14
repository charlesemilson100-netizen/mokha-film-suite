import { notFound } from "next/navigation";
import { getSiteSettings } from "@/lib/content";
import { isLocale } from "@/lib/i18n";

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const site = getSiteSettings();

  return (
    <div className="mx-auto max-w-7xl px-4 md:px-6 py-16">
      <p className="text-xs tracking-[0.25em] uppercase text-soft-gray">About</p>
      <h1 className="font-display text-5xl md:text-7xl uppercase mt-3 tracking-tight">
        {site.personName}
      </h1>
      <p className="font-serif text-2xl text-warm-white/90 mt-4 max-w-2xl">
        Professional filmmaker, creative director, photographer and AI content creator.
      </p>

      <div className="mt-12 grid md:grid-cols-12 gap-10">
        <div className="md:col-span-7 prose-mr space-y-4 text-lg">
          <p>
            Charles Emilson is a Haitian filmmaker and creative director based in Astrakhan,
            Russia. He combines traditional filmmaking, modern advertising, photography,
            marketing psychology and artificial intelligence to create compelling visual
            experiences.
          </p>
          <p>
            His background includes working as a videomaker at MEDIASCOPE Film School,
            creating audiovisual content, participating in creative productions and working
            within a filmmaking education environment.
          </p>
          <p>
            With approximately four years of photography experience and three years in AI
            marketing and content strategy, Charles brings both craft and commercial clarity
            to every project — local or international.
          </p>
        </div>
        <aside className="md:col-span-5 space-y-6">
          <div className="admin-panel rounded-lg p-5">
            <h2 className="font-display uppercase tracking-wide text-sm text-champagne">
              Languages
            </h2>
            <ul className="mt-3 text-sm text-soft-gray space-y-1">
              <li>English</li>
              <li>French</li>
              <li>Russian</li>
              <li>Haitian Creole</li>
            </ul>
          </div>
          <div className="admin-panel rounded-lg p-5">
            <h2 className="font-display uppercase tracking-wide text-sm text-champagne">
              Education
            </h2>
            <ul className="mt-3 text-sm text-soft-gray space-y-2">
              <li>Bachelor&apos;s in Marketing — Astrakhan State Technical University</li>
              <li>Master&apos;s studies in Management — Astrakhan State Technical University</li>
            </ul>
          </div>
          <div className="admin-panel rounded-lg p-5">
            <h2 className="font-display uppercase tracking-wide text-sm text-champagne">
              Identity
            </h2>
            <p className="mt-3 text-sm text-soft-gray leading-relaxed">
              Filmmaker · Film Director · Creative Director · Cinematographer · Video Producer ·
              Commercial Videographer · Photographer · Editor · Motion Designer · AI Filmmaker ·
              Marketing & Content Strategist · Visual Storyteller · Educator
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
