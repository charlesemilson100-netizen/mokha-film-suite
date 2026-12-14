import type { Metadata } from "next";
import { Manrope, Plus_Jakarta_Sans } from "next/font/google";
import { getSiteSettings } from "@/lib/content";
import "./globals.css";

/* Plus Jakarta = Apple/Fluent UI feel for Latin; Manrope covers Cyrillic fallbacks. */
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

const manrope = Manrope({
  subsets: ["latin", "cyrillic"],
  variable: "--font-manrope",
  weight: ["400", "500", "600", "700"],
});

const site = getSiteSettings();

export const metadata: Metadata = {
  title: {
    default: site.seo.title,
    template: `%s · ${site.siteName}`,
  },
  description: site.seo.description,
  openGraph: {
    title: site.seo.title,
    description: site.seo.description,
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="bg-deep-black">
      <body className={`${jakarta.variable} ${manrope.variable} antialiased font-sans`}>
        <div className="film-grain" aria-hidden />
        {children}
      </body>
    </html>
  );
}
