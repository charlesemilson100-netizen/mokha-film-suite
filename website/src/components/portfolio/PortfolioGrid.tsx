"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { portfolioCategories } from "@/lib/content";
import type { Locale, Project, ProjectCategory } from "@/lib/types";

function isCategory(value: string | null): value is ProjectCategory | "all" {
  if (!value) return false;
  return portfolioCategories.some((c) => c.id === value);
}

export function PortfolioGrid({
  projects,
  locale,
  initialCategory = "all",
}: {
  projects: Project[];
  locale: Locale;
  initialCategory?: ProjectCategory | "all";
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
    if (filter === "all") return projects;
    return projects.filter((p) => p.category === filter);
  }, [filter, projects]);

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-8">
        {portfolioCategories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => selectFilter(cat.id)}
            className={`text-xs uppercase tracking-[0.14em] px-3 py-2 rounded border transition-colors ${
              filter === cat.id
                ? "border-admin-blue bg-admin-blue text-white"
                : "border-border text-soft-gray hover:text-warm-white"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {filter !== "all" && (
        <p className="text-xs text-soft-gray mb-4">
          Showing <span className="text-champagne">{filter.replace(/-/g, " ")}</span> · filter
          remembered for this visit
        </p>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((project) => (
          <Link
            key={project.id}
            href={`/${locale}/portfolio/${project.slug}?from=${filter}`}
            className="group admin-panel rounded-lg overflow-hidden"
          >
            <div
              className={
                project.aspect === "vertical"
                  ? "aspect-[9/16] max-h-[420px] mx-auto bg-black"
                  : project.aspect === "square"
                    ? "aspect-square"
                    : "aspect-video"
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={project.coverImage}
                alt=""
                className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-[1.03]"
              />
            </div>
            <div className="p-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] tracking-[0.18em] uppercase text-champagne">
                  {project.status} · {project.year} · {project.aspect}
                </p>
                <h2 className="font-display text-lg uppercase tracking-wide mt-1">
                  {project.title}
                </h2>
                <p className="text-xs text-soft-gray mt-1 line-clamp-2">{project.synopsis}</p>
              </div>
              <span className="btn-admin-danger shrink-0">DETAILS</span>
            </div>
          </Link>
        ))}
      </div>

      {visible.length === 0 && (
        <p className="text-soft-gray text-sm">No projects in this category yet.</p>
      )}
    </div>
  );
}
