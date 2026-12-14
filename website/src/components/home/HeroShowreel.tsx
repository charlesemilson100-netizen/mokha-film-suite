"use client";

import Link from "next/link";
import { useState } from "react";
import { MouseField } from "@/components/home/MouseField";
import { resolvePlayableUrl } from "@/lib/video-source";

type Props = {
  youtubeId: string;
  videoUrl?: string;
  poster: string;
  studioName: string;
  personName: string;
  locale: string;
  labels: {
    watchWithSound: string;
    exploreWork: string;
    startProject: string;
  };
};

export function HeroShowreel({
  youtubeId,
  videoUrl,
  poster,
  studioName,
  personName,
  locale,
  labels,
}: Props) {
  const [soundOn, setSoundOn] = useState(false);
  const prefix = `/${locale}`;
  const direct = resolvePlayableUrl(videoUrl);

  const embedSrc = soundOn
    ? `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&mute=0&controls=1&rel=0&modestbranding=1&playsinline=1`
    : `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&mute=1&controls=0&rel=0&modestbranding=1&playsinline=1&loop=1&playlist=${youtubeId}`;

  return (
    <section className="relative min-h-[88vh] sm:min-h-[92vh] flex items-end overflow-hidden">
      <div className="absolute inset-0">
        {direct ? (
          <video
            className="absolute inset-0 h-full w-full object-cover"
            src={direct}
            poster={poster}
            autoPlay
            muted={!soundOn}
            loop
            playsInline
          />
        ) : youtubeId ? (
          <iframe
            key={soundOn ? "sound" : "mute"}
            className="absolute left-1/2 top-1/2 h-[56.25vw] min-h-full w-[177.78vh] min-w-full -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            src={embedSrc}
            title="Showreel"
            allow="autoplay; encrypted-media; picture-in-picture"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover" />
        )}
        {/* Light veil — let the hero image/video stay dominant on phones */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0e14] via-[#0a0e14]/35 to-transparent md:via-[#0a0e14]/55" />
        <div className="hidden md:block absolute inset-0">
          <MouseField />
        </div>
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 md:px-6 pb-10 sm:pb-14 md:pb-20 pt-24 w-full">
        <p className="text-champagne text-[11px] sm:text-sm font-medium tracking-[0.1em] mb-2">
          {studioName}
        </p>
        <h1 className="font-display text-[2.35rem] leading-[0.95] sm:text-5xl md:text-7xl lg:text-[5.5rem] font-semibold tracking-[-0.04em] max-w-4xl drop-shadow-[0_2px_24px_rgba(0,0,0,0.55)]">
          {personName}
        </h1>

        <div className="mt-5 sm:mt-7 flex flex-wrap items-center gap-2">
          {(direct || youtubeId) && (
            <button
              type="button"
              onClick={() => setSoundOn(true)}
              className="btn-sm btn-primary"
              disabled={soundOn}
            >
              {soundOn ? "Sound on" : labels.watchWithSound}
            </button>
          )}
          <Link href={`${prefix}/portfolio`} className="btn-sm btn-ghost">
            {labels.exploreWork}
          </Link>
          <Link href={`${prefix}/contact`} className="btn-sm btn-ghost">
            {labels.startProject}
          </Link>
        </div>
      </div>
    </section>
  );
}
