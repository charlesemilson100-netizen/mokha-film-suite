import "server-only";

import { randomUUID } from "crypto";
import { readDurableJson, writeDurableJson } from "@/lib/durable-json";
import type { EngagementStore, EngagementSummary, VideoComment } from "@/lib/types";

const STORE_NAME = "engagement.json";
const empty: EngagementStore = { likes: {}, likedBy: {}, views: {}, viewedBy: {}, comments: [] };

async function readStore(): Promise<EngagementStore> {
  const data = await readDurableJson<EngagementStore>(STORE_NAME, empty);
  return {
    likes: data.likes || {},
    likedBy: data.likedBy || {},
    views: data.views || {},
    viewedBy: data.viewedBy || {},
    comments: Array.isArray(data.comments) ? data.comments : [],
  };
}

async function writeStore(store: EngagementStore) {
  await writeDurableJson(STORE_NAME, store);
  return store;
}

export async function getProjectEngagement(projectId: string) {
  const store = await readStore();
  const comments = store.comments
    .filter((c) => c.projectId === projectId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    likes: store.likes[projectId] || 0,
    views: store.views[projectId] || 0,
    comments,
    commentCount: comments.length,
  };
}

export async function getEngagementSummaries(
  projectIds: string[],
): Promise<Record<string, EngagementSummary>> {
  const store = await readStore();
  const out: Record<string, EngagementSummary> = {};
  for (const id of projectIds) {
    out[id] = {
      likes: store.likes[id] || 0,
      views: store.views[id] || 0,
      comments: store.comments.filter((c) => c.projectId === id).length,
    };
  }
  return out;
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

export async function recordView(projectId: string, visitorKey: string) {
  const store = await readStore();
  const key = visitorKey.slice(0, 80) || "anon";
  const list = store.viewedBy[projectId] || [];
  if (list.includes(key)) {
    return { views: store.views[projectId] || 0, counted: false };
  }
  // Cap remembered visitors per project to keep Blob payloads bounded
  store.viewedBy[projectId] = [...list, key].slice(-4000);
  store.views[projectId] = (store.views[projectId] || 0) + 1;
  await writeStore(store);
  return { views: store.views[projectId] || 0, counted: true };
}

export async function addComment(input: {
  projectId: string;
  name: string;
  message: string;
}): Promise<VideoComment> {
  const name = input.name.trim().slice(0, 60);
  const message = input.message.trim().slice(0, 800);
  if (name.length < 2) {
    throw new Error("Please enter your name (at least 2 characters).");
  }
  if (message.length < 2) {
    throw new Error("Please write a short comment.");
  }

  const store = await readStore();
  const comment: VideoComment = {
    id: randomUUID(),
    projectId: input.projectId,
    name,
    message,
    createdAt: new Date().toISOString(),
  };
  store.comments.unshift(comment);
  store.comments = store.comments.slice(0, 500);
  await writeStore(store);
  return comment;
}
