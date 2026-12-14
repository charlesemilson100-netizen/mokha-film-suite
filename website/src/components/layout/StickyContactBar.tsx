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
  if (s.instagram) items.push({ label: "IG", href: s.instagram, external: true });
  items.push({ label: "Brief", href: `/${locale}/contact`, accent: true });

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 md:hidden pointer-events-none safe-bottom">
      <div className="pointer-events-auto mx-2.5 mb-2.5 rounded-2xl border border-border bg-[#0a121c]/96 backdrop-blur-xl shadow-2xl shadow-black/50">
        <div className="flex items-stretch justify-between gap-0.5 p-1">
          {items.map((item) =>
            item.external ? (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                className="flex-1 text-center rounded-xl px-1 py-2.5 text-[10px] font-semibold tracking-wide text-warm-white active:bg-white/10"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.label}
                href={item.href}
                className={`flex-1 text-center rounded-xl px-1 py-2.5 text-[10px] font-semibold tracking-wide active:bg-white/10 ${
                  item.accent ? "text-champagne" : "text-warm-white"
                }`}
              >
                {item.label}
              </Link>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
