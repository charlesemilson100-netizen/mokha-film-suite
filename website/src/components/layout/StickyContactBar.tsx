"use client";

import Link from "next/link";
import { getSiteSettings } from "@/lib/content";
import type { Locale } from "@/lib/types";

export function StickyContactBar({ locale }: { locale: Locale }) {
  const site = getSiteSettings();
  const s = site.socials;

  const items: { label: string; href: string; external?: boolean; accent?: boolean }[] = [];

  if (s.whatsapp) items.push({ label: "WhatsApp", href: s.whatsapp, external: true });
  if (s.telegram) items.push({ label: "Telegram", href: s.telegram, external: true });
  if (s.phone) items.push({ label: "Call", href: `tel:${s.phone}` });
  if (s.instagram) items.push({ label: "Instagram", href: s.instagram, external: true });
  items.push({ label: "Brief", href: `/${locale}/contact`, accent: true });

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 md:hidden pointer-events-none">
      <div className="pointer-events-auto mx-3 mb-3 rounded-2xl border border-border bg-charcoal/95 backdrop-blur-md shadow-2xl shadow-black/50">
        <div className="flex items-stretch justify-between gap-1 p-1.5">
          {items.map((item) =>
            item.external ? (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                className="flex-1 text-center rounded-xl px-1 py-2.5 text-[10px] uppercase tracking-[0.12em] text-warm-white hover:bg-white/5"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.label}
                href={item.href}
                className={`flex-1 text-center rounded-xl px-1 py-2.5 text-[10px] uppercase tracking-[0.12em] hover:bg-white/5 ${
                  item.accent ? "text-champagne font-semibold" : "text-warm-white"
                }`}
              >
                {item.label}
              </Link>
            ),
          )}
        </div>
        {!s.whatsapp && !s.telegram && !s.phone ? (
          <p className="px-3 pb-2 text-[9px] text-soft-gray text-center">
            Add WhatsApp / Telegram / phone in admin for one-tap contact
          </p>
        ) : null}
      </div>
    </div>
  );
}
