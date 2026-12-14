import type { Metadata } from "next";
import { Instrument_Serif, Manrope, Space_Grotesk } from "next/font/google";
import { getSiteSettings } from "@/lib/content";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
});

const manrope = Manrope({
  subsets: ["latin", "cyrillic"],
  variable: "--font-manrope",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument-serif",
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
      <body
        className={`${spaceGrotesk.variable} ${manrope.variable} ${instrumentSerif.variable} antialiased`}
      >
        <div className="film-grain" aria-hidden />
        {children}
      </body>
    </html>
  );
}
