import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Playfair_Display } from "next/font/google";
import Script from "next/script";
import type { ReactNode } from "react";
import { landingText } from "../components/landing/locales";
import SiteShell from "../components/site/SiteShell";
import {
	JsonLd,
	organizationJsonLd,
	websiteJsonLd,
} from "../components/site/jsonld";
import { ogImageUrl, SITE_URL } from "../components/site/seo";
import {
	googleTagSnippet,
	gtmContainerId,
	gtmHeadSnippet,
} from "../components/site/analytics";
import "./globals.css";

/**
 * Self-hosted brand fonts via next/font: no render-blocking Google
 * Fonts stylesheet, no third-party font request, automatic preload
 * and size-adjusted fallbacks (less CLS). Vietnamese subsets are
 * required — the canonical page language is vi.
 */
const beVietnamPro = Be_Vietnam_Pro({
	subsets: ["vietnamese", "latin"],
	weight: ["400", "500", "600", "700", "800"],
	display: "swap",
	variable: "--font-be-vietnam",
});
const playfairDisplay = Playfair_Display({
	subsets: ["vietnamese", "latin"],
	weight: ["700", "800", "900"],
	display: "swap",
	variable: "--font-playfair",
	// PERF-2312: next/font preloads EVERY weight x subset file.
	// Be Vietnam Pro (body/LCP text) keeps its preloads; Playfair
	// is display-only headings with display:swap, so its ~47KB of
	// preloads no longer compete with CSS/hero on first paint —
	// the browser still fetches it as soon as a heading renders.
	preload: false,
});

/**
 * Google Analytics 4 on every MER domain/subdomain (.com + .shop);
 * see components/site/analytics.ts for the shared snippet, host
 * allowlist, cross-domain linker and consent defaults.
 */
const GOOGLE_TAG = googleTagSnippet();
const GTM_ID = gtmContainerId();

/**
 * Root layout for the public apex app (mercms.com). The apex is the
 * indexable storefront surface (ARCH-18/PSEO-23 host policy), so the layout
 * carries no blanket noindex — pages set their own metadata (the landing
 * page builds its SEO via @mer/ui buildSeoMetadata).
 *
 * Be Vietnam Pro and Playfair Display are self-hosted above.
 * Landing styles are a scoped CSS module
 * (components/landing/landing.module.css); the old Velzon Bootstrap
 * landing stylesheet is no longer loaded.
 */
export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
	themeColor: "#1d0f05",
	colorScheme: "light",
};

const defaultOgImage = ogImageUrl(landingText.vi["mer.landing.seoTitle"]);

export const metadata: Metadata = {
	metadataBase: new URL(SITE_URL),
	title: {
		default: landingText.vi["mer.landing.seoTitle"],
		template: "%s",
	},
	description: landingText.vi["mer.landing.seoDescriptionShort"],
	applicationName: "MER Platform",
	authors: [{ name: "MER Team", url: `${SITE_URL}/portfolio` }],
	creator: "MER Team",
	publisher: "MER Platform",
	// Favicon / apple-touch icon come from app/icon.tsx and
	// app/apple-icon.tsx (raster PNG; Google prefers raster favicons).
	manifest: "/manifest.webmanifest",
	robots: {
		index: true,
		follow: true,
		googleBot: {
			index: true,
			follow: true,
			"max-image-preview": "large",
			"max-snippet": -1,
			"max-video-preview": -1,
		},
	},
	openGraph: {
		siteName: "MER Platform",
		type: "website",
		locale: "vi_VN",
		images: [
			{
				url: defaultOgImage,
				width: 1200,
				height: 630,
				alt: landingText.vi["mer.landing.seoTitle"],
				type: "image/png",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		images: [
			{ url: defaultOgImage, alt: landingText.vi["mer.landing.seoTitle"] },
		],
	},
	// Search-engine ownership verification without a code change:
	// set GOOGLE_SITE_VERIFICATION / BING_SITE_VERIFICATION in the
	// VPS .env (values from Search Console / Bing Webmaster Tools).
	verification: {
		...(process.env.GOOGLE_SITE_VERIFICATION
			? { google: process.env.GOOGLE_SITE_VERIFICATION }
			: {}),
		other: {
			"ahrefs-site-verification":
				"a25c3f2b947f112947f37b79764967b319a26b8e8645b1f145881d9ca6356484",
			...(process.env.BING_SITE_VERIFICATION
				? { "msvalidate.01": process.env.BING_SITE_VERIFICATION }
				: {}),
		},
	},
};

export default function Layout({ children }: { children: ReactNode }) {
	return (
		<html lang="vi" className={`${beVietnamPro.variable} ${playfairDisplay.variable}`}>
			<head>
				{GTM_ID ? (
					<>
						<script dangerouslySetInnerHTML={{ __html: gtmHeadSnippet(GTM_ID) }} />
						<script
							async
							src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`}
						/>
					</>
				) : null}
				<Script id="google-tag" strategy="afterInteractive">
					{GOOGLE_TAG}
				</Script>
			</head>
			<body>
				{GTM_ID ? (
					<noscript>
						<iframe
							src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
							height="0"
							width="0"
							style={{ display: "none", visibility: "hidden" }}
							title="gtm"
						/>
					</noscript>
				) : null}
				<JsonLd data={organizationJsonLd} />
				<JsonLd data={websiteJsonLd} />
				<SiteShell>{children}</SiteShell>
			</body>
		</html>
	);
}
