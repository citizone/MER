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
import { ogImageUrl } from "../components/site/seo";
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
 * Google tag (gtag.js), measurement ID G-SS0HEQPR5S. Loaded only on
 * mercms.shop and its subdomains so localhost/preview traffic never
 * reaches the production property. The same snippet lives in the admin
 * root layout (frontend/src/app/layout.tsx) and the static docs pages
 * (infra/docs-site/*.html) — keep all copies in sync.
 */
const GOOGLE_TAG = `(function () {
    var host = window.location.hostname;
    if (host !== "mercms.shop" && !host.endsWith(".mercms.shop")) return;
    window.dataLayer = window.dataLayer || [];
    function gtag() {
        window.dataLayer.push(arguments);
    }
    window.gtag = gtag;
    gtag("js", new Date());
    gtag("config", "G-SS0HEQPR5S");
    // Load gtag.js when the browser is idle (or after 2.5s) so its
    // ~180KiB never competes with first paint; events queue in
    // dataLayer meanwhile and flush once the script arrives.
    var load = function () {
        var script = document.createElement("script");
        script.async = true;
        script.src =
            "https://www.googletagmanager.com/gtag/js?id=G-SS0HEQPR5S";
        document.head.appendChild(script);
    };
    if ("requestIdleCallback" in window) {
        window.requestIdleCallback(load, { timeout: 2500 });
    } else {
        window.setTimeout(load, 2500);
    }
})();`;

/**
 * Root layout for the public apex app (mercms.shop). The apex is the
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
	metadataBase: new URL("https://mercms.shop"),
	title: {
		default: landingText.vi["mer.landing.seoTitle"],
		template: "%s",
	},
	description: landingText.vi["mer.landing.seoDescriptionShort"],
	applicationName: "MER Platform",
	authors: [{ name: "MER Team", url: "https://mercms.shop/portfolio" }],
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
				<Script id="google-tag" strategy="afterInteractive">
					{GOOGLE_TAG}
				</Script>
			</head>
			<body>
				<JsonLd data={organizationJsonLd} />
				<JsonLd data={websiteJsonLd} />
				<SiteShell>{children}</SiteShell>
			</body>
		</html>
	);
}
