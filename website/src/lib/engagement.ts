import "server-only";

import { randomUUID } from "crypto";
import { readDurableJson, writeDurableJson } from "@/lib/durable-json";
import type { EngagementStore, VideoComment } from "@/lib/types";

const STORE_NAME = "engagement.json";
const empty: EngagementStore = { likes: {}, likedBy: {}, comments: [] };

async function readStore(): Promise<EngagementStore> {
  const data = await readDurableJson<EngagementStore>(STORE_NAME, empty);
  return {
    likes: data.likes || {},
    likedBy: data.likedBy || {},
    comments: Array.isArray(data.comments) ? data.comments : [],
  };
}

async function writeStore(store: EngagementStore) {
  await writeDurableJson(STORE_NAME, store);
  return store;
}

export async function getProjectEngagement(projectId: string) {
  const store = await readStore();
  return {
    likes: store.likes[projectId] || 0,
    comments: store.comments
      .filter((c) => c.projectId === projectId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

export async function toggleLike(projectId: string, visitorKey: string) {
  const store = await readStore();
  const list = store.likedBy[projectId] || [];
  const already = list.includes(visitorKey);
  if (already) {
    store.likedBy[projectId] = list.filter((k) => k !== visitorKey);
    store.likes[projectId] = Math.max(0, (store.likes[projectId] || 1) - 1);
  } else {
    store.likedBy[projectId] = [...list, visitorKey];
    store.likes[projectId] = (store.likes[projectId] || 0) + 1;
  }
  await writeStore(store);
  return {
    likes: store.likes[projectId] || 0,
    liked: !already,
  };
}

export async function addComment(input: {
  projectId: string;
  name: string;
  message: string;
}): Promise<VideoComment> {
  const store = await readStore();
  const comment: VideoComment = {
    id: randomUUID(),
    projectId: input.projectId,
    name: input.name.slice(0, 60),
    message: input.message.slice(0, 800),
    createdAt: new Date().toISOString(),
  };
  store.comments.unshift(comment);
  store.comments = store.comments.slice(0, 500);
  await writeStore(store);
  return comment;
}
