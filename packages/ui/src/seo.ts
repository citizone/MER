export type SeoSurface = 'storefront' | 'erp';

export interface SeoInput {
  title: string;
  description?: string;
  /** Absolute canonical URL for the page. */
  canonicalUrl: string;
  /** Public storefront pages are indexable; the ERP app is always noindex. */
  surface: SeoSurface;
  imageUrl?: string;
  locale?: string;
}

export interface SeoMetadata {
  title: string;
  description?: string;
  canonicalUrl: string;
  robots: string;
  openGraph: {
    title: string;
    description?: string;
    url: string;
    type: 'website';
    imageUrl?: string;
    locale?: string;
  };
}

const DEFAULT_DESCRIPTION_LIMIT = 160;

function clampDescription(description: string | undefined): string | undefined {
  if (!description) return undefined;
  const trimmed = description.trim();
  return trimmed.length <= DEFAULT_DESCRIPTION_LIMIT ? trimmed : `${trimmed.slice(0, DEFAULT_DESCRIPTION_LIMIT - 1)}…`;
}

/**
 * SEO metadata builder for public surfaces (ARCH-10). Storefront pages are
 * indexable with a canonical URL and Open Graph tags; ERP screens always
 * emit noindex/nofollow per ADR-0001/0002.
 */
export function buildSeoMetadata(input: SeoInput): SeoMetadata {
  const title = input.title.trim();
  if (!title) throw new RangeError('SEO title is required');
  if (!/^https?:\/\//.test(input.canonicalUrl)) throw new RangeError('SEO canonicalUrl must be absolute');
  const description = clampDescription(input.description);
  const metadata: SeoMetadata = {
    title,
    canonicalUrl: input.canonicalUrl,
    robots: input.surface === 'storefront' ? 'index,follow' : 'noindex,nofollow',
    openGraph: { title, url: input.canonicalUrl, type: 'website' },
  };
  if (description !== undefined) {
    metadata.description = description;
    metadata.openGraph.description = description;
  }
  if (input.imageUrl !== undefined) metadata.openGraph.imageUrl = input.imageUrl;
  if (input.locale !== undefined) metadata.openGraph.locale = input.locale;
  return metadata;
}
