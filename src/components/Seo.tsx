import { Helmet } from "react-helmet-async";
import { useLocation } from "react-router-dom";
import type { PageMeta } from "@/lib/seo";
import { SITE_LOGO, SITE_NAME, applyQueryToMeta, buildMeta, isOgCardImage, ogImageForPath } from "@/lib/seo";
import { getStaticRoute } from "@/lib/routes";

interface SeoProps extends PageMeta {
  /** Structured data blocks emitted as application/ld+json. */
  jsonLd?: unknown[];
  /** Prerender status hint (e.g. 404, 410). The real HTTP status is set by netlify/edge-functions/seo.ts. */
  statusCode?: number;
}

/**
 * The one place head metadata is written. Every page renders exactly one of
 * these, so titles, descriptions, canonicals and social tags can never drift.
 *
 * The Netlify edge function writes the same tags into the HTML before it is
 * sent (marked data-rh="true"), and Helmet replaces them here once React loads.
 * Both sides run `applyQueryToMeta`, so ?page=2 and filter URLs get the same
 * title/canonical/robots on the server and in the browser.
 */
export function Seo({ jsonLd = [], statusCode, ...rawMeta }: SeoProps) {
  const { search } = useLocation();
  const { title, description, canonical, image: rawImage, noindex, type = "website" } =
    statusCode && statusCode >= 400 ? { ...rawMeta, noindex: true } : applyQueryToMeta(rawMeta, search);
  // No image (or the bare logo) -> the section share card, matching the
  // middleware head so Helmet never swaps in a plainer card after load.
  const image = !rawImage || rawImage === SITE_LOGO
    ? ogImageForPath(new URL(canonical).pathname) : rawImage;
  const ogCard = isOgCardImage(image);

  return (
    <Helmet prioritizeSeoTags>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={canonical} />
      {noindex ? (
        <meta name="robots" content="noindex, follow" />
      ) : (
        <meta name="robots" content="index, follow, max-image-preview:large" />
      )}
      {statusCode && (
        <meta name="prerender-status-code" content={String(statusCode)} />
      )}

      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content={type} />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={image} />
      {ogCard && <meta property="og:image:width" content="1200" />}
      {ogCard && <meta property="og:image:height" content="630" />}
      {ogCard && <meta property="og:image:type" content="image/png" />}
      <meta property="og:image:alt" content={title} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />
      <meta name="twitter:image:alt" content={title} />

      {jsonLd.map((block, i) => (
        <script type="application/ld+json" key={i}>
          {JSON.stringify(block)}
        </script>
      ))}
    </Helmet>
  );
}

/** Head tags for a page listed in src/lib/routes.ts (About, Terms, …). */
export function StaticPageSeo({ path, jsonLd }: { path: string; jsonLd?: unknown[] }) {
  const route = getStaticRoute(path);
  const meta = buildMeta({
    title: route?.title ?? SITE_NAME,
    description: route?.description ?? "",
    path,
    rawTitle: !route,
    // Non-indexable static routes (contact/terms/privacy): noindex,follow,
    // matching the middleware and their absence from the sitemap.
    noindex: route ? !route.indexable : false,
  });
  return <Seo {...meta} jsonLd={jsonLd} />;
}
