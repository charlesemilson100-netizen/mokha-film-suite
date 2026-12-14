import { createClient, type SanityClient } from "next-sanity";

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || "placeholder";
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || "production";
const apiVersion = process.env.NEXT_PUBLIC_SANITY_API_VERSION || "2025-01-01";

/**
 * Returns a Sanity client only when a real project id is configured.
 * With the default `placeholder` id, returns null so the app can fall back to local content seeds.
 */
export function getSanityClient(): SanityClient | null {
  if (!projectId || projectId === "placeholder") {
    return null;
  }

  return createClient({
    projectId,
    dataset,
    apiVersion,
    useCdn: true,
  });
}

export const sanityConfig = {
  projectId,
  dataset,
  apiVersion,
  hasRealProject: Boolean(projectId && projectId !== "placeholder"),
} as const;
