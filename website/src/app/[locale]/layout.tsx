import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { StickyContactBar } from "@/components/layout/StickyContactBar";
import { ThemeStyle } from "@/components/theme/ThemeStyle";
import { getSiteSettingsAsync } from "@/lib/content-server";
import { isLocale } from "@/lib/i18n";

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();

  const site = await getSiteSettingsAsync();

  return (
    <>
      <ThemeStyle />
      {site.analytics.gaId ? (
        <>
          <script
            async
            src={`https://www.googletagmanager.com/gtag/js?id=${site.analytics.gaId}`}
          />
          <script
            dangerouslySetInnerHTML={{
              __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${site.analytics.gaId}');`,
            }}
          />
        </>
      ) : null}
      <SiteHeader locale={raw} logoUrl={site.logoUrl} siteName={site.siteName} />
      <main className="min-h-screen pt-[4.25rem]">{children}</main>
      <SiteFooter locale={raw} />
      <StickyContactBar locale={raw} />
    </>
  );
}
