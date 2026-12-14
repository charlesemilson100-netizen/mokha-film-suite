import { getSiteSettingsAsync } from "@/lib/content-server";

/** Inject admin-customizable brand CSS variables on every public page. */
export async function ThemeStyle() {
  const site = await getSiteSettingsAsync();
  const t = site.theme;
  const css = `
:root{
  --deep-black:${t.deepBlack};
  --charcoal:${t.charcoal};
  --warm-white:${t.warmWhite};
  --mocha:${t.mocha};
  --champagne:${t.champagne};
  --soft-gray:${t.softGray};
  --admin-blue:${t.adminBlue};
  --admin-red:${t.adminRed};
  --accent:${t.accent || t.champagne};
  --accent-soft:${t.accentSoft || "#A8E0FF"};
  --border: color-mix(in srgb, ${t.accent || t.champagne} 22%, transparent);
}
`;
  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}
