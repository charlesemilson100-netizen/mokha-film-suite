import Link from "next/link";
import { getSiteSettings } from "@/lib/content";
import type { Locale } from "@/lib/types";

export function SiteFooter({ locale }: { locale: Locale }) {
  const site = getSiteSettings();
  const year = new Date().getFullYear();
  const s = site.socials;

  return (
    <footer className="border-t border-border mt-24">
      <div className="mx-auto max-w-7xl px-4 md:px-6 py-12 grid gap-10 md:grid-cols-3">
        <div>
          <p className="font-display text-2xl tracking-[0.14em] uppercase">Mr RE</p>
          <p className="text-soft-gray text-sm mt-2">
            {site.personName} · {site.studioName}
          </p>
          <p className="text-soft-gray text-sm mt-1">
            {site.location}
            {site.availableWorldwide ? " · Available worldwide" : ""}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href={`/${locale}/contact`} className="btn-sm btn-primary">
              Start a project
            </Link>
            <Link href={`/${locale}/portfolio`} className="btn-sm btn-ghost">
              Watch work
            </Link>
          </div>
        </div>

        <div className="flex flex-col gap-2 text-sm">
          <p className="text-xs uppercase tracking-[0.16em] text-soft-gray mb-1">Explore</p>
          <Link href={`/${locale}/portfolio`} className="text-soft-gray hover:text-warm-white">
            Portfolio
          </Link>
          <Link href={`/${locale}/about`} className="text-soft-gray hover:text-warm-white">
            About
          </Link>
          <Link href={`/${locale}/services`} className="text-soft-gray hover:text-warm-white">
            Services
          </Link>
          <Link href={`/${locale}/ai-studio`} className="text-soft-gray hover:text-warm-white">
            AI Studio
          </Link>
          <Link href={`/${locale}/contact`} className="text-soft-gray hover:text-warm-white">
            Contact / brief
          </Link>
        </div>

        <div className="flex flex-col gap-2 text-sm">
          <p className="text-xs uppercase tracking-[0.16em] text-soft-gray mb-1">Connect</p>
          {s.youtube && (
            <a href={s.youtube} target="_blank" rel="noreferrer" className="text-soft-gray hover:text-champagne">
              YouTube
            </a>
          )}
          {s.instagram && (
            <a href={s.instagram} target="_blank" rel="noreferrer" className="text-soft-gray hover:text-champagne">
              Instagram
            </a>
          )}
          {s.photographySite && (
            <a
              href={s.photographySite}
              target="_blank"
              rel="noreferrer"
              className="text-soft-gray hover:text-champagne"
            >
              Photography site
            </a>
          )}
          {s.whatsapp && (
            <a href={s.whatsapp} className="text-soft-gray hover:text-champagne">
              WhatsApp
            </a>
          )}
          {s.telegram && (
            <a href={s.telegram} className="text-soft-gray hover:text-champagne">
              Telegram
            </a>
          )}
          {s.phone && (
            <a href={`tel:${s.phone}`} className="text-soft-gray hover:text-champagne">
              Call {s.phone}
            </a>
          )}
        </div>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-soft-gray">
        © {year} {site.personName}. {site.siteName}. All rights reserved.
      </div>
    </footer>
  );
}
