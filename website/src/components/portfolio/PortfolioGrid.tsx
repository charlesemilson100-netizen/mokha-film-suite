"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { VideoCard } from "@/components/portfolio/VideoCard";
import { portfolioCategories } from "@/lib/content";
import type { EngagementSummary, Locale, Project, ProjectCategory } from "@/lib/types";

function isCategory(value: string | null): value is ProjectCategory | "all" {
  if (!value) return false;
  return portfolioCategories.some((c) => c.id === value);
}

export function PortfolioGrid({
  projects,
  locale,
  initialCategory = "all",
  stats = {},
}: {
  projects: Project[];
  locale: Locale;
  initialCategory?: ProjectCategory | "all";
  stats?: Record<string, EngagementSummary>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const fromUrl = searchParams.get("cat");
  const [filter, setFilter] = useState<ProjectCategory | "all">(
    isCategory(fromUrl) ? fromUrl : initialCategory,
  );

  useEffect(() => {
    const cat = searchParams.get("cat");
    if (isCategory(cat)) setFilter(cat);
  }, [searchParams]);

  function selectFilter(next: ProjectCategory | "all") {
    setFilter(next);
    const params = new URLSearchParams(searchParams.toString());
    if (next === "all") params.delete("cat");
    else params.set("cat", next);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    try {
      sessionStorage.setItem("mr-re-portfolio-cat", next);
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    if (fromUrl) return;
    try {
      const saved = sessionStorage.getItem("mr-re-portfolio-cat");
      if (isCategory(saved) && saved !== "all") {
        setFilter(saved);
        const params = new URLSearchParams(searchParams.toString());
        params.set("cat", saved);
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible = useMemo(() => {
    const list = filter === "all" ? projects : projects.filter((p) => p.category === filter);
    // Alternate horizontal / vertical when many items share one aspect — keeps the feed lively
    const horizontals = list.filter((p) => p.aspect !== "vertical");
    const verticals = list.filter((p) => p.aspect === "vertical");
    if (verticals.length === 0 || horizontals.length === 0) return list;
    const mixed: Project[] = [];
    let hi = 0;
    let vi = 0;
    while (hi < horizontals.length || vi < verticals.length) {
      if (hi < horizontals.length) mixed.push(horizontals[hi++]);
      if (vi < verticals.length) mixed.push(verticals[vi++]);
    }
    return mixed;
  }, [filter, projects]);

  return (
    <div>
      <div className="filter-rail -mx-4 px-4 md:mx-0 md:px-0 mb-5 md:mb-8">
        <div className="flex gap-2 overflow-x-auto pb-1 snap-x snap-mandatory no-scrollbar">
          {portfolioCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => selectFilter(cat.id)}
              className={`snap-start shrink-0 ${filter === cat.id ? "chip chip-active" : "chip"}`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {filter !== "all" && (
        <p className="text-xs text-soft-gray mb-3 md:mb-4">
          Showing <span className="text-champagne">{filter.replace(/-/g, " ")}</span>
        </p>
      )}

      {/* Masonry-style columns: vertical + horizontal cards stack naturally */}
      <div className="video-masonry">
        {visible.map((project) => (
          <VideoCard
            key={project.id}
            project={project}
            href={`/${locale}/portfolio/${project.slug}?from=${filter}`}
            compact
            watchLabel="Play"
            stats={stats[project.id]}
          />
        ))}
      </div>

      {visible.length === 0 && (
        <p className="text-soft-gray text-sm py-10 text-center">No projects in this category yet.</p>
      )}
    </div>
  );
}
