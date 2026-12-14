"use client";

import Link from "next/link";
import { useState } from "react";

type Props = {
  youtubeId: string;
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

  const embedSrc = soundOn
    ? `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&mute=0&controls=1&rel=0&modestbranding=1&playsinline=1`
    : `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&mute=1&controls=0&rel=0&modestbranding=1&playsinline=1&loop=1&playlist=${youtubeId}`;

  return (
    <section className="relative min-h-[92vh] flex items-end overflow-hidden">
      <div className="absolute inset-0">
        {youtubeId ? (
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
        <div className="absolute inset-0 bg-gradient-to-t from-deep-black via-deep-black/70 to-black/25" />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 md:px-6 pb-20 pt-32 w-full">
        <p className="text-champagne text-xs tracking-[0.35em] uppercase mb-4">{studioName}</p>
        <h1 className="font-display text-5xl md:text-7xl lg:text-8xl tracking-tight uppercase max-w-4xl">
          {personName}
        </h1>
        <p className="font-serif text-2xl md:text-3xl text-warm-white/90 mt-4 whitespace-pre-line max-w-xl">
          {headlineSupporting}
        </p>
        <p className="prose-mr mt-6 max-w-2xl text-base md:text-lg">{description}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          {youtubeId ? (
            <button
              type="button"
              onClick={() => setSoundOn(true)}
              className="btn-primary"
              disabled={soundOn}
            >
              {soundOn ? "Playing with sound" : labels.watchWithSound}
            </button>
          ) : null}
          <Link href={`${prefix}/portfolio`} className="btn-ghost">
            {labels.exploreWork}
          </Link>
          <Link href={`${prefix}/contact`} className="btn-ghost">
            {labels.startProject}
          </Link>
        </div>
        <p className="mt-8 text-xs tracking-[0.2em] uppercase text-soft-gray">{labels.basedIn}</p>
      </div>
    </section>
  );
}
