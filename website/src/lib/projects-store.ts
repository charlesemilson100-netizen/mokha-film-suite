import { promises as fs } from "fs";
import path from "path";
import { projects as seedProjects } from "@/content/projects";
import type { Project } from "@/lib/types";

export type ProjectsStore = {
  custom: Project[];
  hiddenIds: string[];
  updatedAt: string | null;
};

const storePath = path.join(process.cwd(), "src/content/projects.store.json");

export async function readProjectsStore(): Promise<ProjectsStore> {
  try {
    const raw = await fs.readFile(storePath, "utf8");
    const data = JSON.parse(raw) as ProjectsStore;
    return {
      custom: Array.isArray(data.custom) ? data.custom : [],
      hiddenIds: Array.isArray(data.hiddenIds) ? data.hiddenIds : [],
      updatedAt: data.updatedAt || null,
    };
  } catch {
    return { custom: [], hiddenIds: [], updatedAt: null };
  }
}

export async function writeProjectsStore(store: ProjectsStore): Promise<ProjectsStore> {
  const next: ProjectsStore = {
    custom: store.custom,
    hiddenIds: store.hiddenIds,
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(storePath, JSON.stringify(next, null, 2) + "\n", "utf8");
  return next;
}

export function mergeProjects(store: ProjectsStore): Project[] {
  const hidden = new Set(store.hiddenIds);
  const customBySlug = new Map(store.custom.map((p) => [p.slug, p]));
  const customByVideo = new Map(
    store.custom
      .filter((p) => p.youtubeId || p.vimeoId)
      .map((p) => [p.youtubeId || `v:${p.vimeoId}`, p]),
  );

  const fromSeed = seedProjects
    .filter((p) => !hidden.has(p.id))
    .map((p) => {
      const override =
        customBySlug.get(p.slug) ||
        (p.youtubeId ? customByVideo.get(p.youtubeId) : undefined);
      if (override && override.id.startsWith("custom-")) {
        // keep seed unless slug was fully replaced by custom entry with same slug
        return { ...p, source: "seed" as const };
      }
      return { ...p, source: "seed" as const };
    });

  const seedSlugs = new Set(fromSeed.map((p) => p.slug));
  const seedVideos = new Set(
    fromSeed.map((p) => p.youtubeId || (p.vimeoId ? `v:${p.vimeoId}` : "")).filter(Boolean),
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
): Promise<{ store: ProjectsStore; added: number; skipped: number }> {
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
  return { store: next, added, skipped };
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
