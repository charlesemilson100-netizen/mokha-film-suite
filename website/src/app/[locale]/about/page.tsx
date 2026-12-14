import { notFound } from "next/navigation";
import { getSiteSettingsAsync } from "@/lib/content-server";
import { isLocale } from "@/lib/i18n";

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const site = await getSiteSettingsAsync();

  return (
    <div className="mx-auto max-w-7xl px-4 md:px-6 py-16 pb-28 md:pb-16">
      <p className="text-sm font-medium text-soft-gray">About</p>
      <h1 className="font-display text-5xl md:text-7xl font-semibold mt-3 tracking-tight">
        {site.personName}
      </h1>
      <p className="text-2xl text-warm-white/90 mt-4 max-w-2xl font-medium tracking-tight">
        Professional filmmaker, creative director, photographer and AI content creator.
      </p>

      <div className="mt-12 grid md:grid-cols-12 gap-10 items-start">
        <div className="md:col-span-5">
          <div className="surface-card overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={site.portraitUrl || site.heroPoster}
              alt={site.personName}
              className="w-full aspect-[4/5] object-cover object-center"
            />
          </div>
          <p className="text-xs text-soft-gray mt-3">
            Replace this portrait anytime in Admin → Site settings (upload or paste a URL from{" "}
            <a href={site.socials.photographySite} className="text-champagne underline">
              mokhafilm.ru
            </a>
            ).
          </p>
        </div>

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

          <div className="grid sm:grid-cols-2 gap-4 pt-4">
            <div className="surface-card p-5">
              <h2 className="font-display font-semibold text-sm text-champagne">Languages</h2>
              <ul className="mt-3 text-sm text-soft-gray space-y-1">
                <li>English</li>
                <li>French</li>
                <li>Russian</li>
                <li>Haitian Creole</li>
              </ul>
            </div>
            <div className="surface-card p-5">
              <h2 className="font-display font-semibold text-sm text-champagne">Education</h2>
              <ul className="mt-3 text-sm text-soft-gray space-y-2">
                <li>Bachelor&apos;s in Marketing — Astrakhan State Technical University</li>
                <li>Master&apos;s studies in Management — Astrakhan State Technical University</li>
              </ul>
            </div>
          </div>

          <div className="surface-card p-5">
            <h2 className="font-display font-semibold text-sm text-champagne">Identity</h2>
            <p className="mt-3 text-sm text-soft-gray leading-relaxed">
              Filmmaker · Film Director · Creative Director · Cinematographer · Video Producer ·
              Commercial Videographer · Photographer · Editor · Motion Designer · AI Filmmaker ·
              Marketing & Content Strategist · Visual Storyteller · Educator
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
