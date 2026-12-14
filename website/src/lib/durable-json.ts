import "server-only";

import { promises as fs } from "fs";
import path from "path";
import { get, put } from "@vercel/blob";

/**
 * Durable JSON / file documents for admin data.
 * - Local/dev: writes under src/content/ (or public/uploads)
 * - Vercel: uses Vercel Blob because the deploy filesystem is read-only (EROFS)
 */

function useBlob() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function localPath(name: string) {
  return path.join(process.cwd(), "src/content", name);
}

export async function readDurableJson<T>(name: string, fallback: T): Promise<T> {
  if (useBlob()) {
    try {
      const result = await get(`mr-re/${name}`, {
        access: "private",
        useCache: false,
      });
      if (!result) return fallback;
      const text = await new Response(result.stream).text();
      if (!text.trim()) return fallback;
      return JSON.parse(text) as T;
    } catch {
      return fallback;
    }
  }

  try {
    const raw = await fs.readFile(localPath(name), "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function writeDurableJson<T>(name: string, data: T): Promise<T> {
  const body = JSON.stringify(data, null, 2) + "\n";

  if (useBlob()) {
    await put(`mr-re/${name}`, body, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
    return data;
  }

  await fs.writeFile(localPath(name), body, "utf8");
  return data;
}

export async function putDurableFile(
  pathname: string,
  data: Buffer | ArrayBuffer,
  contentType: string,
): Promise<{ url: string; pathname: string }> {
  const safe = pathname.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);

  if (useBlob()) {
    const blob = await put(`mr-re/uploads/${Date.now()}-${safe}`, data, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType,
    });
    // Private store → serve through authenticated proxy so <img> works
    return {
      url: `/api/media?key=${encodeURIComponent(blob.pathname)}`,
      pathname: blob.pathname,
    };
  }

  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadsDir, { recursive: true });
  const filename = `${Date.now()}-${safe}`;
  const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data);
  await fs.writeFile(path.join(uploadsDir, filename), buffer);
  return { url: `/uploads/${filename}`, pathname: filename };
}

export async function readDurableBinary(pathname: string): Promise<{
  stream: ReadableStream;
  contentType: string;
} | null> {
  if (!useBlob()) return null;
  const result = await get(pathname, { access: "private", useCache: true });
  if (!result?.stream) return null;
  return {
    stream: result.stream,
    contentType: result.blob.contentType || "application/octet-stream",
  };
}

export function durableBackend(): "blob" | "filesystem" {
  return useBlob() ? "blob" : "filesystem";
}
