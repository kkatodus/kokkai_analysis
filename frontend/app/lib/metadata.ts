/**
 * Shared metadata constants and helpers for consistent site-wide metadata.
 */

export const SITE_URL = "https://www.kokkaidoc.com";

/**
 * Base OpenGraph metadata shared across all pages.
 * Next.js merges openGraph shallowly (page replaces layout completely),
 * so pages must spread this base to inherit images/siteName/locale/type.
 */
export const baseOpenGraph = {
  siteName: "KOKKAI DOC",
  locale: "ja_JP",
  type: "website" as const,
  images: [
    {
      url: `${SITE_URL}/og-image.png`,
      width: 1200,
      height: 630,
      alt: "KOKKAI DOC のトップページ",
    },
  ],
};
