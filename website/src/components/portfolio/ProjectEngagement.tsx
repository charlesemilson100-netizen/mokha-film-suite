"use client";

import { useEffect, useState } from "react";
import type { VideoComment } from "@/lib/types";

function visitorKey() {
  try {
    const key = "mr_re_visitor";
    let v = localStorage.getItem(key);
    if (!v) {
      v = crypto.randomUUID();
      localStorage.setItem(key, v);
    }
    return v;
  } catch {
    return "anon";
  }
}

export function ProjectEngagement({ projectId }: { projectId: string }) {
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);
  const [comments, setComments] = useState<VideoComment[]>([]);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    fetch(`/api/engagement?projectId=${encodeURIComponent(projectId)}`)
      .then((r) => r.json())
      .then((data) => {
        setLikes(data.likes || 0);
        setComments(data.comments || []);
      })
      .catch(() => undefined);
  }, [projectId]);

  async function onLike() {
    const res = await fetch("/api/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "like", projectId, visitorKey: visitorKey() }),
    });
    const data = await res.json();
    if (res.ok) {
      setLikes(data.likes);
      setLiked(data.liked);
    }
  }

  async function onComment(e: React.FormEvent) {
    e.preventDefault();
    setStatus("");
    const res = await fetch("/api/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "comment", projectId, name, message }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatus(data.error || "Could not post");
      return;
    }
    setComments((prev) => [data.comment, ...prev]);
    setMessage("");
    setStatus("Comment posted on this site (not YouTube).");
  }

  return (
    <section className="mt-10 surface-card p-5 md:p-6">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight">On this site</h2>
          <p className="text-sm text-soft-gray mt-1">
            Likes and comments stay on Mr RE — they are not sent to YouTube.
          </p>
        </div>
        <button type="button" onClick={onLike} className="btn-primary">
          {liked ? "Liked" : "Like"} · {likes}
        </button>
      </div>

      <form onSubmit={onComment} className="mt-6 grid gap-3 md:grid-cols-[180px_1fr_auto]">
        <input
          required
          minLength={2}
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-[10px] border border-border bg-black/30 px-3 py-2 text-sm"
        />
        <input
          required
          minLength={2}
          placeholder="Say something about this piece…"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="rounded-[10px] border border-border bg-black/30 px-3 py-2 text-sm"
        />
        <button type="submit" className="btn-ghost">
          Comment
        </button>
      </form>
      {status ? <p className="text-sm text-champagne mt-2">{status}</p> : null}

      <ul className="mt-6 space-y-3">
        {comments.map((c) => (
          <li key={c.id} className="border-t border-border pt-3">
            <p className="text-sm font-medium">{c.name}</p>
            <p className="text-sm text-soft-gray mt-1">{c.message}</p>
            <p className="text-[11px] text-soft-gray/80 mt-1">
              {new Date(c.createdAt).toLocaleString()}
            </p>
          </li>
        ))}
        {comments.length === 0 ? (
          <li className="text-sm text-soft-gray">Be the first to react on this site.</li>
        ) : null}
      </ul>
    </section>
  );
}
