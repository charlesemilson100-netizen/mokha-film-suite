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
  headlineSupporting: string;
  description: string;
  locale: string;
  labels: {
    watchWithSound: string;
    exploreWork: string;
    startProject: string;
    basedIn: string;
  };
};

export function HeroShowreel({
  youtubeId,
  videoUrl,
  poster,
  studioName,
  personName,
  headlineSupporting,
  description,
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
    <section className="relative min-h-[92vh] flex items-end overflow-hidden">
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
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0e14] via-[#0a0e14]/75 to-black/15" />
        <MouseField />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 md:px-6 pb-24 md:pb-20 pt-28 md:pt-32 w-full reveal">
        <p className="text-champagne text-xs sm:text-sm font-medium tracking-[0.08em] mb-3 md:mb-4">
          {studioName}
        </p>
        <h1 className="font-display text-[2.6rem] leading-[0.95] sm:text-5xl md:text-7xl lg:text-[5.5rem] font-semibold tracking-[-0.04em] max-w-4xl">
          {personName}
        </h1>
        <p className="text-lg sm:text-xl md:text-2xl text-warm-white/90 mt-4 md:mt-5 whitespace-pre-line max-w-xl font-medium tracking-[-0.02em]">
          {headlineSupporting}
        </p>
        <p className="prose-mr mt-4 md:mt-6 max-w-2xl text-sm sm:text-base md:text-lg line-clamp-4 md:line-clamp-none">
          {description}
        </p>
        <div className="mt-6 md:mt-8 flex flex-wrap gap-2.5 md:gap-3">
          {(direct || youtubeId) && (
            <button
              type="button"
              onClick={() => setSoundOn(true)}
              className="btn-primary"
              disabled={soundOn}
            >
              {soundOn ? "Playing with sound" : labels.watchWithSound}
            </button>
          )}
          <Link href={`${prefix}/portfolio`} className="btn-ghost">
            {labels.exploreWork}
          </Link>
          <Link href={`${prefix}/contact`} className="btn-ghost">
            {labels.startProject}
          </Link>
        </div>
        <p className="mt-6 md:mt-8 text-xs sm:text-sm text-soft-gray">{labels.basedIn}</p>
      </div>
    </section>
  );
}
