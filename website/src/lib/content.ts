import { beforeAfter } from "@/content/before-after";
import { projects as seedProjects } from "@/content/projects";
import settingsOverride from "@/content/settings.override.json";
import { services } from "@/content/services";
import { siteSettings } from "@/content/site";
import type {
  BeforeAfter,
  Project,
  ProjectCategory,
  Service,
  SiteSettings,
  Testimonial,
} from "@/lib/types";

export const portfolioCategories: {
  id: ProjectCategory | "all";
  label: string;
}[] = [
  { id: "all", label: "All Projects" },
  { id: "films", label: "Films" },
  { id: "commercials", label: "Commercials" },
  { id: "music-videos", label: "Music Videos" },
  { id: "real-estate", label: "Real Estate" },
  { id: "ai-productions", label: "AI Productions" },
  { id: "photography", label: "Photography" },
  { id: "social-media", label: "Social Media" },
  { id: "motion-graphics", label: "Motion Graphics" },
  { id: "behind-the-scenes", label: "Behind the Scenes" },
];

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

export function getSiteSettings(): SiteSettings {
  return deepMerge(
    siteSettings as unknown as Record<string, unknown>,
    settingsOverride as Record<string, unknown>,
  ) as unknown as SiteSettings;
}

/** Seed projects only — safe for client bundles. Prefer getProjectsAsync on the server. */
export function getProjects(): Project[] {
  return [...seedProjects]
    .map((p) => ({ ...p, source: "seed" as const }))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getProjectBySlug(slug: string): Project | undefined {
  return getProjects().find((project) => project.slug === slug);
}

export function getFeaturedProjects(): Project[] {
  return getProjects().filter((project) => project.featured);
}

export function getProjectsByCategory(category: ProjectCategory | "all"): Project[] {
  if (category === "all") return getProjects();
  return getProjects().filter((p) => p.category === category);
}

export function getServices(): Service[] {
  return services;
}

export function getServiceBySlug(slug: string): Service | undefined {
  return services.find((service) => service.slug === slug);
}

export function getBeforeAfter(): BeforeAfter[] {
  return beforeAfter;
}

/** No fabricated quotes — empty until real testimonials are added. */
export function getTestimonials(): Testimonial[] {
  return [];
}

const categoryToServiceSlug: Record<ProjectCategory, string> = {
  films: "filmmaking",
  commercials: "commercial",
  "music-videos": "filmmaking",
  "real-estate": "real-estate",
  "ai-productions": "ai-video",
  photography: "photography",
  "social-media": "social-media",
  "motion-graphics": "post-production",
  "behind-the-scenes": "filmmaking",
};

export function getHireServiceForCategory(category: ProjectCategory): Service | undefined {
  return getServiceBySlug(categoryToServiceSlug[category]);
}

export function getSimilarProjects(project: Project, limit = 3): Project[] {
  const related = (project.relatedSlugs || [])
    .map((slug) => getProjectBySlug(slug))
    .filter((p): p is Project => Boolean(p));

  if (related.length >= limit) return related.slice(0, limit);

  const sameCategory = getProjects().filter(
    (p) => p.id !== project.id && p.category === project.category && !related.some((r) => r.id === p.id),
  );

  return [...related, ...sameCategory].slice(0, limit);
}
