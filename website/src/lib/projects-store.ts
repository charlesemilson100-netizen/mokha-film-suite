import "server-only";

import { projects as seedProjects } from "@/content/projects";
import { durableBackend, readDurableJson, writeDurableJson } from "@/lib/durable-json";
import type { Project } from "@/lib/types";

export type ProjectsStore = {
  custom: Project[];
  hiddenIds: string[];
  updatedAt: string | null;
};

const STORE_NAME = "projects.store.json";
const emptyStore: ProjectsStore = { custom: [], hiddenIds: [], updatedAt: null };

export async function readProjectsStore(): Promise<ProjectsStore> {
  const data = await readDurableJson<ProjectsStore>(STORE_NAME, emptyStore);
  return {
    custom: Array.isArray(data.custom) ? data.custom : [],
    hiddenIds: Array.isArray(data.hiddenIds) ? data.hiddenIds : [],
    updatedAt: data.updatedAt || null,
  };
}

export async function writeProjectsStore(store: ProjectsStore): Promise<ProjectsStore> {
  const next: ProjectsStore = {
    custom: store.custom,
    hiddenIds: store.hiddenIds,
    updatedAt: new Date().toISOString(),
  };
  await writeDurableJson(STORE_NAME, next);
  return next;
}

export function mergeProjects(store: ProjectsStore): Project[] {
  const hidden = new Set(store.hiddenIds);
  const customBySlug = new Map(store.custom.map((p) => [p.slug, p]));

  const fromSeed = seedProjects
    .filter((p) => !hidden.has(p.id))
    .map((p) => {
      const override = customBySlug.get(p.slug);
      if (override) {
        return {
          ...p,
          ...override,
          id: p.id,
          slug: p.slug,
          source: override.source || ("manual" as const),
          coverImage: override.customThumb || override.coverImage || p.coverImage,
        };
      }
      return { ...p, source: "seed" as const };
    });

  const seedSlugs = new Set(seedProjects.map((p) => p.slug));
  const seedVideos = new Set(
    seedProjects.map((p) => p.youtubeId || (p.vimeoId ? `v:${p.vimeoId}` : "")).filter(Boolean),
  );

  const extras = store.custom.filter((p) => {
    if (seedSlugs.has(p.slug)) return false;
    const key = p.youtubeId || (p.vimeoId ? `v:${p.vimeoId}` : "");
    if (key && seedVideos.has(key)) return false;
    return true;
  });

  return [...fromSeed, ...extras].sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function getMergedProjects(): Promise<Project[]> {
  const store = await readProjectsStore();
  return mergeProjects(store);
}

export async function upsertProjects(
  incoming: Project[],
  opts: { replaceDuplicates?: boolean } = {},
): Promise<{ store: ProjectsStore; added: number; skipped: number; backend: string }> {
  const store = await readProjectsStore();
  const existingVideoKeys = new Set(
    [...seedProjects, ...store.custom]
      .map((p) => p.youtubeId || (p.vimeoId ? `v:${p.vimeoId}` : ""))
      .filter(Boolean),
  );
  const existingSlugs = new Set([...seedProjects, ...store.custom].map((p) => p.slug));

  let added = 0;
  let skipped = 0;
  const nextCustom = [...store.custom];

  for (const project of incoming) {
    const videoKey = project.youtubeId || (project.vimeoId ? `v:${project.vimeoId}` : "");
    const dupVideo = videoKey && existingVideoKeys.has(videoKey);
    const dupSlug = existingSlugs.has(project.slug);

    if ((dupVideo || dupSlug) && !opts.replaceDuplicates) {
      skipped += 1;
      continue;
    }

    if (dupSlug && opts.replaceDuplicates) {
      const idx = nextCustom.findIndex((p) => p.slug === project.slug);
      if (idx >= 0) nextCustom[idx] = project;
      else nextCustom.push(project);
    } else {
      nextCustom.push(project);
      if (videoKey) existingVideoKeys.add(videoKey);
      existingSlugs.add(project.slug);
    }
    added += 1;
  }

  const next = await writeProjectsStore({
    ...store,
    custom: nextCustom,
  });
  return { store: next, added, skipped, backend: durableBackend() };
}

export async function hideProject(id: string): Promise<ProjectsStore> {
  const store = await readProjectsStore();
  if (id.startsWith("custom-")) {
    return writeProjectsStore({
      ...store,
      custom: store.custom.filter((p) => p.id !== id),
    });
  }
  if (!store.hiddenIds.includes(id)) {
    return writeProjectsStore({
      ...store,
      hiddenIds: [...store.hiddenIds, id],
    });
  }
  return store;
}

export async function restoreProject(id: string): Promise<ProjectsStore> {
  const store = await readProjectsStore();
  return writeProjectsStore({
    ...store,
    hiddenIds: store.hiddenIds.filter((x) => x !== id),
  });
}

/** Force every YouTube project to use original i.ytimg.com art (+ optional view counts). */
export async function refreshYoutubeMedia(): Promise<{
  updated: number;
  withViews: number;
  backend: string;
}> {
  const { fetchYoutubeStatistics, youtubeThumb } = await import("@/lib/youtube");
  const store = await readProjectsStore();
  const merged = mergeProjects(store);
  const ytIds = merged.map((p) => p.youtubeId).filter(Boolean) as string[];
  const stats = await fetchYoutubeStatistics(ytIds);

  let updated = 0;
  let withViews = 0;
  const nextCustom = [...store.custom];

  for (const project of merged) {
    if (!project.youtubeId) continue;
    const thumb = youtubeThumb(project.youtubeId);
    const st = stats[project.youtubeId];
    const patch: Partial<Project> = {
      youtubeThumb: thumb,
      coverImage: project.customThumb || thumb,
    };
    if (st) {
      patch.youtubeViewCount = st.viewCount;
      if (st.vertical) patch.aspect = "vertical";
      withViews += 1;
    }

    const entry: Project = {
      ...project,
      ...patch,
      id: project.id.startsWith("custom-") ? project.id : `custom-${project.slug}`,
    };
    const idx = nextCustom.findIndex((p) => p.id === project.id || p.slug === project.slug);
    if (idx >= 0) {
      nextCustom[idx] = { ...nextCustom[idx], ...entry, id: nextCustom[idx].id };
    } else {
      nextCustom.push(entry);
    }
    updated += 1;
  }

  await writeProjectsStore({ ...store, custom: nextCustom });
  return { updated, withViews, backend: durableBackend() };
}

export async function patchProject(
  id: string,
  patch: Partial<Project>,
): Promise<{ ok: true; project: Project } | { ok: false; error: string }> {
  const store = await readProjectsStore();
  const merged = mergeProjects(store);
  const current = merged.find((p) => p.id === id);
  if (!current) return { ok: false, error: "Project not found" };

  const next: Project = {
    ...current,
    ...patch,
    id: current.id,
    slug: current.slug,
  };

  if (patch.customThumb) {
    next.coverImage = patch.customThumb;
  }

  const idx = store.custom.findIndex((p) => p.id === id || p.slug === current.slug);
  const customEntry: Project = {
    ...next,
    id: current.id.startsWith("custom-") ? current.id : `custom-${current.slug}`,
  };

  if (idx >= 0) {
    store.custom[idx] = { ...store.custom[idx], ...customEntry, id: store.custom[idx].id };
  } else {
    store.custom.push(customEntry);
  }

  await writeProjectsStore(store);
  return { ok: true, project: next };
}
