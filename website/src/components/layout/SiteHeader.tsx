"use client";

import Link from "next/link";
import { useState } from "react";
import { localeLabels, locales, t } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

type Props = {
  locale: Locale;
  logoUrl?: string;
  siteName?: string;
};

export function SiteHeader({ locale, logoUrl, siteName = "Mr RE" }: Props) {
  const [open, setOpen] = useState(false);
  const prefix = `/${locale}`;

  const links = [
    { href: prefix, label: t(locale, "nav_home") },
    { href: `${prefix}/about`, label: t(locale, "nav_about") },
    { href: `${prefix}/portfolio`, label: t(locale, "nav_portfolio") },
    { href: `${prefix}/services`, label: t(locale, "nav_services") },
    { href: `${prefix}/ai-studio`, label: t(locale, "nav_ai") },
    { href: `${prefix}/photography`, label: t(locale, "nav_photo") },
    { href: `${prefix}/contact`, label: t(locale, "nav_contact") },
  ];

  return (
    <header className="fixed top-0 inset-x-0 z-40 glass-nav">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="flex h-[4.25rem] items-center justify-between gap-4">
          <Link href={prefix} className="flex items-center gap-2.5">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt={siteName} className="h-8 w-auto max-w-[140px] object-contain" />
            ) : (
              <span className="font-display text-[1.35rem] font-semibold tracking-[-0.03em] text-warm-white">
                {siteName}
              </span>
            )}
            <span className="hidden sm:inline text-[11px] font-medium tracking-[0.12em] text-champagne">
              MOKHA FILM
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-1 text-[13px] text-soft-gray">
            {links.slice(1).map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="px-3 py-2 rounded-[10px] hover:text-warm-white hover:bg-white/5 transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <label className="sr-only" htmlFor="lang">
              Language
            </label>
            <select
              id="lang"
              className="bg-white/5 border border-border rounded-[10px] text-xs px-2.5 py-1.5 text-soft-gray backdrop-blur"
              value={locale}
              onChange={(e) => {
                const next = e.target.value as Locale;
                const path = window.location.pathname.replace(
                  /^\/(en|ru|fr|ht)/,
                  `/${next}`,
                );
                window.location.href = path;
              }}
            >
              {locales.map((code) => (
                <option key={code} value={code} className="bg-charcoal">
                  {localeLabels[code]}
                </option>
              ))}
            </select>

            <Link
              href={`${prefix}/contact`}
              className="hidden md:inline-flex btn-primary text-sm"
            >
              {t(locale, "cta_work")}
            </Link>

            <button
              type="button"
              className="lg:hidden border border-border rounded-[10px] px-3 py-1.5 text-xs bg-white/5"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
            >
              Menu
            </button>
          </div>
        </div>

        {open && (
          <div className="lg:hidden pb-4 flex flex-col gap-1 border-t border-border pt-3">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="text-sm text-soft-gray hover:text-warm-white rounded-[10px] px-3 py-2 hover:bg-white/5"
              >
                {link.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
