import { beforeAfter } from "@/content/before-after";
import { projects } from "@/content/projects";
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
  { id: "all", label: "All" },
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

export function getSiteSettings(): SiteSettings {
  return siteSettings;
}

export function getProjects(): Project[] {
  return [...projects].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getProjectBySlug(slug: string): Project | undefined {
  return projects.find((project) => project.slug === slug);
}

export function getFeaturedProjects(): Project[] {
  return getProjects().filter((project) => project.featured);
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
