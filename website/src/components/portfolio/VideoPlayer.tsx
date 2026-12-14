"use client";

import { useState } from "react";

type Aspect = "horizontal" | "vertical" | "square";

type Props = {
  youtubeId?: string;
  vimeoId?: string;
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
  poster,
  title,
  aspect = "horizontal",
  className = "",
}: Props) {
  const [playing, setPlaying] = useState(false);
  const hasEmbed = Boolean(youtubeId || vimeoId);

  return (
    <div className={`w-full ${className}`}>
      <div
        className={`relative overflow-hidden rounded-lg bg-black border border-border ${frameClass[aspect]}`}
      >
        {!playing || !hasEmbed ? (
          <button
            type="button"
            onClick={() => hasEmbed && setPlaying(true)}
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
              <span className="btn-admin shadow-lg shadow-black/40 group-hover:scale-105 transition-transform">
                {hasEmbed ? "WATCH" : "PREVIEW"}
              </span>
            </div>
            <div className="absolute bottom-4 left-4 right-4">
              <p className="font-display text-lg md:text-2xl tracking-wide uppercase">
                {title}
              </p>
              <p className="text-[10px] tracking-[0.18em] uppercase text-soft-gray mt-1">
                {aspect === "vertical"
                  ? "Vertical · 9:16 safe frame"
                  : aspect === "square"
                    ? "Square · 1:1 safe frame"
                    : "Widescreen · 16:9 safe frame"}
              </p>
              {!hasEmbed && (
                <p className="text-soft-gray text-sm mt-1">
                  Add a YouTube or Vimeo link in admin to enable playback.
                </p>
              )}
            </div>
          </button>
        ) : youtubeId ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://player.vimeo.com/video/${vimeoId}?autoplay=1&playsinline=1`}
            title={title}
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
          />
        )}
      </div>
    </div>
  );
}
