import Link from "next/link";
import { getSiteSettings } from "@/lib/content";
import type { Locale } from "@/lib/types";

export function SiteFooter({ locale }: { locale: Locale }) {
  const site = getSiteSettings();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border mt-24">
      <div className="mx-auto max-w-7xl px-4 md:px-6 py-12 grid gap-8 md:grid-cols-3">
        <div>
          <p className="font-display text-2xl tracking-[0.14em] uppercase">Mr RE</p>
          <p className="text-soft-gray text-sm mt-2">
            {site.personName} · {site.studioName}
          </p>
          <p className="text-soft-gray text-sm mt-1">
            {site.location}
            {site.availableWorldwide ? " · Available worldwide" : ""}
          </p>
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <Link href={`/${locale}/portfolio`} className="text-soft-gray hover:text-warm-white">
            Portfolio
          </Link>
          <Link href={`/${locale}/services`} className="text-soft-gray hover:text-warm-white">
            Services
          </Link>
          <Link href={`/${locale}/ai-studio`} className="text-soft-gray hover:text-warm-white">
            AI Studio
          </Link>
          <Link href={`/${locale}/contact`} className="text-soft-gray hover:text-warm-white">
            Contact
          </Link>
        </div>
        <div className="flex flex-col gap-2 text-sm">
          {site.socials.youtube && (
            <a
              href={site.socials.youtube}
              target="_blank"
              rel="noreferrer"
              className="text-soft-gray hover:text-champagne"
            >
              YouTube
            </a>
          )}
          {site.socials.instagram && (
            <a
              href={site.socials.instagram}
              target="_blank"
              rel="noreferrer"
              className="text-soft-gray hover:text-champagne"
            >
              Instagram
            </a>
          )}
          {site.socials.photographySite && (
            <a
              href={site.socials.photographySite}
              target="_blank"
              rel="noreferrer"
              className="text-soft-gray hover:text-champagne"
            >
              Photography site
            </a>
          )}
          {site.socials.whatsapp && (
            <a href={site.socials.whatsapp} className="text-soft-gray hover:text-champagne">
              WhatsApp
            </a>
          )}
          {site.socials.telegram && (
            <a href={site.socials.telegram} className="text-soft-gray hover:text-champagne">
              Telegram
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
