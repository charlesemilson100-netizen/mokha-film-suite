import { notFound } from "next/navigation";
import { PortfolioGrid } from "@/components/portfolio/PortfolioGrid";
import { getProjects } from "@/lib/content";
import { isLocale } from "@/lib/i18n";

export default async function PortfolioPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();

  return (
    <div className="mx-auto max-w-7xl px-4 md:px-6 py-16">
      <p className="text-xs tracking-[0.25em] uppercase text-soft-gray">Portfolio</p>
      <h1 className="font-display text-5xl md:text-6xl uppercase mt-3 tracking-tight">
        Selected & developing work
      </h1>
      <p className="prose-mr mt-4 max-w-2xl">
        Published client work, personal films, experimental AI productions and creative
        concepts — clearly labeled. Cover images marked as placeholders until final assets
        are uploaded in admin.
      </p>
      <div className="mt-10">
        <PortfolioGrid projects={getProjects()} locale={raw} />
      </div>
    </div>
  );
}
