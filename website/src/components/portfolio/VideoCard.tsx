import Link from "next/link";
import type { Project } from "@/lib/types";
import { displayThumb } from "@/lib/video-source";

type Props = {
  project: Project;
  href: string;
  /** denser YouTube-browse layout */
  compact?: boolean;
  watchLabel?: string;
};

export function VideoCard({ project, href, compact = false, watchLabel = "Play" }: Props) {
  const thumb = displayThumb(project);
  const isVertical = project.aspect === "vertical";

  return (
    <Link
      href={href}
      className={`group video-card block overflow-hidden rounded-[12px] ${
        compact ? "bg-transparent" : "surface-card"
      }`}
    >
      <div
        className={`relative overflow-hidden bg-black ${
          isVertical && !compact
            ? "aspect-[9/16] max-h-[280px] sm:max-h-none"
            : "aspect-video"
        } ${compact ? "rounded-[10px]" : ""}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={thumb}
          alt=""
          className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-[1.04] group-active:scale-[1.02]"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10 opacity-80 group-hover:opacity-95 transition-opacity" />

        <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-white/95 backdrop-blur-sm tabular-nums">
          {project.year}
        </span>

        {/* Always-on mobile cue; expands to labeled orb on hover/active */}
        <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="play-orb play-orb-idle md:opacity-0 md:group-hover:opacity-100 group-active:opacity-100 transition-all duration-200">
            <span className="play-orb-icon" aria-hidden />
            <span className="play-orb-label">{watchLabel}</span>
          </span>
        </span>
      </div>

      <div className={compact ? "pt-2 px-0.5 min-h-[3.35rem]" : "p-3 sm:p-4"}>
        <p className="text-[10px] sm:text-xs font-medium text-champagne line-clamp-1">
          {project.category.replace(/-/g, " ")}
          {project.featured ? " · featured" : ""}
        </p>
        <h2
          className={`font-display font-semibold tracking-tight mt-0.5 text-warm-white ${
            compact
              ? "text-[13px] leading-snug line-clamp-2 min-h-[2.1em]"
              : "text-base sm:text-lg line-clamp-2"
          }`}
        >
          {project.title}
        </h2>
        {!compact ? (
          <p className="text-xs text-soft-gray mt-1 line-clamp-2 hidden sm:block">{project.synopsis}</p>
        ) : null}
      </div>
    </Link>
  );
}
