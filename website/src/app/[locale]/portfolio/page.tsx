import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PortfolioGrid } from "@/components/portfolio/PortfolioGrid";
import { getProjectsAsync } from "@/lib/content-server";
import { isLocale } from "@/lib/i18n";
import type { ProjectCategory } from "@/lib/types";

export default async function PortfolioPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const sp = await searchParams;
  const cat = typeof sp.cat === "string" ? sp.cat : "all";
  const initialCategory = cat as ProjectCategory | "all";
  const projects = await getProjectsAsync();

  return (
    <div className="mx-auto max-w-7xl px-3 sm:px-4 md:px-6 py-10 sm:py-16 pb-28 md:pb-16">
      <p className="text-sm font-medium text-soft-gray">Portfolio</p>
      <h1 className="font-display text-3xl sm:text-5xl md:text-6xl font-semibold mt-2 sm:mt-3 tracking-tight">
        Selected & developing work
      </h1>
      <p className="prose-mr mt-3 sm:mt-4 max-w-2xl text-sm sm:text-base">
        Swipe filters · tap any thumb to watch. Layout mirrors a YouTube browse feed on phones.
      </p>
      <div className="mt-6 sm:mt-10">
        <Suspense fallback={<p className="text-soft-gray text-sm">Loading portfolio…</p>}>
          <PortfolioGrid
            projects={projects}
            locale={raw}
            initialCategory={initialCategory}
          />
        </Suspense>
      </div>
    </div>
  );
}
