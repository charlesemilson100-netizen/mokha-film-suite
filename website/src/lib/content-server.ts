import "server-only";

import { siteSettings } from "@/content/site";
import settingsOverrideSeed from "@/content/settings.override.json";
import { readDurableJson } from "@/lib/durable-json";
import { mergeProjects, readProjectsStore } from "@/lib/projects-store";
import type { Project, SiteSettings } from "@/lib/types";

function deepMerge<T extends Record<string, unknown>>(
  base: T,
  override: Record<string, unknown>,
): T {
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      typeof out[key] === "object" &&
      out[key] &&
      !Array.isArray(out[key])
    ) {
      out[key] = deepMerge(
        out[key] as Record<string, unknown>,
        value as Record<string, unknown>,
      );
    } else if (value !== undefined) {
      out[key] = value;
    }
  }
  return out as T;
}

export async function getSiteSettingsAsync(): Promise<SiteSettings> {
  const durable = await readDurableJson<Record<string, unknown>>("settings.override.json", {});
  return deepMerge(
    deepMerge(
      siteSettings as unknown as Record<string, unknown>,
      settingsOverrideSeed as Record<string, unknown>,
    ),
    durable,
  ) as unknown as SiteSettings;
}

export async function getProjectsAsync(): Promise<Project[]> {
  const store = await readProjectsStore();
  return mergeProjects(store);
}

export async function getProjectBySlugAsync(slug: string): Promise<Project | undefined> {
  const all = await getProjectsAsync();
  return all.find((project) => project.slug === slug);
}

export async function getFeaturedProjectsAsync(): Promise<Project[]> {
  return (await getProjectsAsync()).filter((project) => project.featured);
}

export async function getSimilarProjectsAsync(project: Project, limit = 3): Promise<Project[]> {
  const all = await getProjectsAsync();
  const related = (project.relatedSlugs || [])
    .map((slug) => all.find((p) => p.slug === slug))
    .filter((p): p is Project => Boolean(p));

  if (related.length >= limit) return related.slice(0, limit);

  const sameCategory = all.filter(
    (p) => p.id !== project.id && p.category === project.category && !related.some((r) => r.id === p.id),
  );

  return [...related, ...sameCategory].slice(0, limit);
}
