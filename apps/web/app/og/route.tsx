import { ImageResponse } from "next/og";
import { OgCard } from "../../components/site/og-card";

/**
 * Per-page share card: /og?title=<page title>&kicker=<section>.
 * Referenced by components/site/seo.ts as og:image / twitter:image so
 * every page shares a real 1200x630 PNG (SVG og:images are ignored by
 * Facebook, X and Google Discover). Title is capped and rendered as
 * text only, so the endpoint cannot be used as an open image proxy.
 */
export function GET(request: Request) {
	const { searchParams } = new URL(request.url);
	const title =
		searchParams.get("title")?.slice(0, 140) ||
		"MER Platform — Backend chắc, website nhanh";
	const kicker = searchParams.get("kicker")?.slice(0, 32) || undefined;
	return new ImageResponse(<OgCard title={title} kicker={kicker} />, {
		width: 1200,
		height: 630,
		headers: {
			"Cache-Control":
				"public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
		},
	});
}
