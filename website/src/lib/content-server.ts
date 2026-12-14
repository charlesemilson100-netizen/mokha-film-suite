import "server-only";

import { mergeProjects, readProjectsStore } from "@/lib/projects-store";
import type { Project } from "@/lib/types";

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
