"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { portfolioCategories } from "@/lib/content";
import type { Locale, Project, ProjectCategory } from "@/lib/types";

export function PortfolioGrid({
  projects,
  locale,
}: {
  projects: Project[];
  locale: Locale;
}) {
  const [filter, setFilter] = useState<ProjectCategory | "all">("all");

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
            onClick={() => setFilter(cat.id)}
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

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((project) => (
          <Link
            key={project.id}
            href={`/${locale}/portfolio/${project.slug}`}
            className="group admin-panel rounded-lg overflow-hidden"
          >
            <div
              className={
                project.aspect === "vertical"
                  ? "aspect-[3/4]"
                  : project.aspect === "square"
                    ? "aspect-square"
                    : "aspect-video"
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={project.coverImage}
                alt=""
                className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
              />
            </div>
            <div className="p-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] tracking-[0.18em] uppercase text-champagne">
                  {project.status} · {project.year}
                </p>
                <h2 className="font-display text-lg uppercase tracking-wide mt-1">
                  {project.title}
                </h2>
                <p className="text-xs text-soft-gray mt-1 line-clamp-2">
                  {project.synopsis}
                </p>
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
