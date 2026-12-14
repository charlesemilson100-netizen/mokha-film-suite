"use client";

import { useMemo, useState } from "react";
import { resolvePlayableUrl } from "@/lib/video-source";

type Aspect = "horizontal" | "vertical" | "square";

type Props = {
  youtubeId?: string;
  vimeoId?: string;
  videoUrl?: string;
  poster: string;
  title: string;
  aspect?: Aspect;
  className?: string;
};

const frameClass: Record<Aspect, string> = {
  horizontal: "aspect-video w-full",
  vertical: "aspect-[9/16] w-full max-w-[420px] mx-auto",
  square: "aspect-square w-full max-w-xl mx-auto",
};

const objectFit: Record<Aspect, string> = {
  horizontal: "object-cover object-center",
  vertical: "object-cover object-center",
  square: "object-cover object-center",
};

export function VideoPlayer({
  youtubeId,
  vimeoId,
  videoUrl,
  poster,
  title,
  aspect = "horizontal",
  className = "",
}: Props) {
  const [playing, setPlaying] = useState(false);
  const direct = useMemo(() => resolvePlayableUrl(videoUrl), [videoUrl]);
  const mode = direct ? "direct" : vimeoId ? "vimeo" : youtubeId ? "youtube" : "none";
  const hasPlayback = mode !== "none";

  return (
    <div className={`w-full ${className}`}>
      <div
        className={`relative overflow-hidden rounded-[14px] bg-black border border-border ${frameClass[aspect]}`}
      >
        {!playing || !hasPlayback ? (
          <button
            type="button"
            onClick={() => hasPlayback && setPlaying(true)}
            className="group absolute inset-0 w-full h-full text-left"
            aria-label={`Play ${title}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={poster}
              alt=""
              className={`absolute inset-0 h-full w-full ${objectFit[aspect]}`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="btn-primary shadow-lg group-hover:scale-105 transition-transform">
                {hasPlayback ? "Watch" : "Preview"}
              </span>
            </div>
            <div className="absolute bottom-4 left-4 right-4">
              <p className="font-display text-lg md:text-2xl font-semibold tracking-tight">
                {title}
              </p>
              <p className="text-xs text-soft-gray mt-1">
                {aspect === "vertical"
                  ? "Vertical · 9:16 safe frame"
                  : aspect === "square"
                    ? "Square · 1:1 safe frame"
                    : "Widescreen · 16:9 safe frame"}
                {mode === "direct" ? " · Direct play (no sign-in)" : ""}
                {mode === "youtube" ? " · YouTube embed" : ""}
              </p>
              {!hasPlayback && (
                <p className="text-soft-gray text-sm mt-1">
                  Add a direct video link (mp4 / Yandex / Drive) in admin for sign-in-free playback.
                </p>
              )}
            </div>
          </button>
        ) : mode === "direct" && direct ? (
          <video
            className="absolute inset-0 h-full w-full bg-black"
            src={direct}
            poster={poster}
            controls
            autoPlay
            playsInline
            preload="metadata"
          />
        ) : mode === "vimeo" ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://player.vimeo.com/video/${vimeoId}?autoplay=1&playsinline=1`}
            title={title}
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        )}
      </div>
      {mode === "youtube" ? (
        <p className="text-xs text-soft-gray mt-2">
          Tip: YouTube may ask some viewers to sign in. Upload an mp4 / Yandex Disk / Drive link in
          admin to play without a Google login.
        </p>
      ) : null}
    </div>
  );
}
