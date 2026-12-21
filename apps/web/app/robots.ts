import type { MetadataRoute } from "next";

/**
 * Everything on the apex is public and indexable except /da-luu,
 * which carries a noindex meta tag. /da-luu is deliberately NOT
 * disallowed here: a robots block would stop Google from ever
 * reading that noindex, and the URL could still surface from links.
 * Admin/demo live on other hosts with their own robots policy, so
 * no admin paths exist on this surface to block.
 *
 * AI search/answer crawlers are named explicitly with the same
 * allow-all policy so no bot has to guess (and none is slowed by
 * a crawl-delay): every public page is static HTML.
 */
const AI_CRAWLERS = [
	"GPTBot",
	"OAI-SearchBot",
	"ChatGPT-User",
	"ClaudeBot",
	"Claude-SearchBot",
	"PerplexityBot",
	"Google-Extended",
	"Applebot-Extended",
	"meta-externalagent",
	"Bytespider",
	"CCBot",
];

export default function robots(): MetadataRoute.Robots {
	return {
		rules: [
			{ userAgent: "*", allow: "/" },
			...AI_CRAWLERS.map((userAgent) => ({ userAgent, allow: "/" })),
		],
		sitemap: "https://mercms.shop/sitemap.xml",
		host: "https://mercms.shop",
	};
}
