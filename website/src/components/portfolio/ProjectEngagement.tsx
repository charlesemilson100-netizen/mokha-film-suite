"use client";

import { useEffect, useState } from "react";
import { formatCount } from "@/lib/format";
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

function savedName() {
  try {
    return localStorage.getItem("mr_re_comment_name") || "";
  } catch {
    return "";
  }
}

export function ProjectEngagement({
  projectId,
  youtubeViewCount,
}: {
  projectId: string;
  youtubeViewCount?: number;
}) {
  const [likes, setLikes] = useState(0);
  const [views, setViews] = useState(0);
  const [liked, setLiked] = useState(false);
  const [comments, setComments] = useState<VideoComment[]>([]);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    setName(savedName());
    const key = visitorKey();
    fetch(`/api/engagement?projectId=${encodeURIComponent(projectId)}`)
      .then((r) => r.json())
      .then((data) => {
        setLikes(data.likes || 0);
        setViews(data.views || 0);
        setComments(data.comments || []);
      })
      .catch(() => undefined);

    fetch("/api/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "view", projectId, visitorKey: key }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (typeof data.views === "number") setViews(data.views);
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
    } else {
      setStatus(data.error || "Could not like");
    }
  }

  async function onComment(e: React.FormEvent) {
    e.preventDefault();
    setStatus("");
    const trimmedName = name.trim();
    const trimmedMessage = message.trim();
    if (trimmedName.length < 2) {
      setStatus("Add your name to comment (required).");
      return;
    }
    if (trimmedMessage.length < 2) {
      setStatus("Write a short comment.");
      return;
    }

    setPosting(true);
    try {
      const res = await fetch("/api/engagement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "comment",
          projectId,
          name: trimmedName,
          message: trimmedMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error || "Could not post comment");
        return;
      }
      try {
        localStorage.setItem("mr_re_comment_name", trimmedName);
      } catch {
        /* ignore */
      }
      setComments((prev) => [data.comment, ...prev]);
      setMessage("");
      setStatus("Comment posted.");
    } catch {
      setStatus("Network error — try again in a moment.");
    } finally {
      setPosting(false);
    }
  }

  const shownViews =
    typeof youtubeViewCount === "number" && youtubeViewCount > 0
      ? youtubeViewCount
      : views;
  const viewLabel =
    typeof youtubeViewCount === "number" && youtubeViewCount > 0
      ? "YouTube views"
      : "Site views";

  return (
    <section className="mt-10 surface-card p-5 md:p-6">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight">Reactions</h2>
          <p className="text-sm text-soft-gray mt-1">
            Likes & comments stay on this site. Name is required to comment.
          </p>
          <p className="text-xs text-soft-gray mt-2 tabular-nums">
            {formatCount(shownViews)} {viewLabel}
            {" · "}
            {formatCount(likes)} likes
            {" · "}
            {formatCount(comments.length)} comments
          </p>
        </div>
        <button type="button" onClick={onLike} className="btn-sm btn-primary">
          {liked ? "Liked" : "Like"} · {likes}
        </button>
      </div>

      <form onSubmit={onComment} className="mt-6 grid gap-3 md:grid-cols-[180px_1fr_auto]">
        <input
          required
          minLength={2}
          maxLength={60}
          placeholder="Your name (required)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-[10px] border border-border bg-black/30 px-3 py-2 text-sm"
          autoComplete="name"
        />
        <input
          required
          minLength={2}
          maxLength={800}
          placeholder="Say something about this piece…"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="rounded-[10px] border border-border bg-black/30 px-3 py-2 text-sm"
        />
        <button type="submit" className="btn-sm btn-ghost" disabled={posting}>
          {posting ? "Posting…" : "Comment"}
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
          <li className="text-sm text-soft-gray">Be the first to leave a comment.</li>
        ) : null}
      </ul>
    </section>
  );
}
