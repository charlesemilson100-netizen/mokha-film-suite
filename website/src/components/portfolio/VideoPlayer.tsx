"use client";

import { useState } from "react";

type Props = {
  youtubeId?: string;
  vimeoId?: string;
  poster: string;
  title: string;
  aspect?: "horizontal" | "vertical" | "square";
};

const aspectClass = {
  horizontal: "aspect-video",
  vertical: "aspect-[9/16] max-w-md mx-auto",
  square: "aspect-square max-w-xl mx-auto",
};

export function VideoPlayer({
  youtubeId,
  vimeoId,
  poster,
  title,
  aspect = "horizontal",
}: Props) {
  const [playing, setPlaying] = useState(false);
  const hasEmbed = Boolean(youtubeId || vimeoId);

  return (
    <div
      className={`relative overflow-hidden rounded-lg bg-charcoal border border-border ${aspectClass[aspect]}`}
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
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="btn-admin shadow-lg shadow-black/40 group-hover:scale-105 transition-transform">
              {hasEmbed ? "WATCH" : "PREVIEW"}
            </span>
          </div>
          <div className="absolute bottom-4 left-4 right-4">
            <p className="font-display text-lg md:text-2xl tracking-wide uppercase">
              {title}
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
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <iframe
          className="absolute inset-0 h-full w-full"
          src={`https://player.vimeo.com/video/${vimeoId}?autoplay=1`}
          title={title}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
        />
      )}
    </div>
  );
}
