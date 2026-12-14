"use client";

import Link from "next/link";
import { useState } from "react";
import { localeLabels, locales, t } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

type Props = {
  locale: Locale;
};

export function SiteHeader({ locale }: Props) {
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
        <div className="flex h-16 items-center justify-between gap-4">
          <Link href={prefix} className="flex items-baseline gap-2">
            <span className="font-display text-xl tracking-[0.12em] uppercase text-warm-white">
              Mr RE
            </span>
            <span className="hidden sm:inline text-[10px] tracking-[0.2em] uppercase text-soft-gray">
              MOKHA FILM
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-5 text-sm text-soft-gray">
            {links.slice(1).map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="hover:text-warm-white transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <label className="sr-only" htmlFor="lang">
              Language
            </label>
            <select
              id="lang"
              className="bg-transparent border border-border rounded-md text-xs px-2 py-1 text-soft-gray"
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
              className="lg:hidden border border-border rounded-md px-3 py-1 text-xs uppercase tracking-wider"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
            >
              Menu
            </button>
          </div>
        </div>

        {open && (
          <div className="lg:hidden pb-4 flex flex-col gap-3 border-t border-border pt-3">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="text-sm text-soft-gray hover:text-warm-white"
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
