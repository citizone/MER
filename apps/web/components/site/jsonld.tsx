/**
 * JSON-LD structured data (schema.org) rendered into the static HTML.
 * Only real, verifiable facts are declared: no invented ratings,
 * reviews, prices or legal-entity details: /bang-gia ranges are
 * reference budgets, so no Offer/price is declared anywhere.
 * Public identity is the MER Team /
 * MER Platform brand only — never a real person's name or photo.
 */
import { PRICING_PACKAGES } from "./pricing";
import {
	ogImageUrl,
	schemaImageUrl,
	SITE_CONTENT_DATE,
	SITE_MODIFIED_DATE,
	SITE_URL,
} from "./seo";

export function JsonLd({ data }: { data: Record<string, unknown> }) {
	// Escape the characters that can break out of the script element:
	// detail-page schema carries CMS/user-supplied titles (MER Tech,
	// food, classifieds), so a title containing "</script>" must stay
	// inert JSON text, never markup. \uXXXX escapes are valid JSON
	// string escapes, so parsers still read the original value.
	const json = JSON.stringify(data)
		.replace(/</g, "\\u003c")
		.replace(/>/g, "\\u003e")
		.replace(/&/g, "\\u0026")
		.replace(/\u2028/g, "\\u2028")
		.replace(/\u2029/g, "\\u2029");
	return (
		<script
			type="application/ld+json"
			dangerouslySetInnerHTML={{ __html: json }}
		/>
	);
}

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;

export const organizationJsonLd = {
	"@context": "https://schema.org",
	"@type": "Organization",
	"@id": ORGANIZATION_ID,
	name: "MER Platform",
	alternateName: "MER",
	url: SITE_URL,
	logo: {
		"@type": "ImageObject",
		url: `${SITE_URL}/icon`,
		width: 512,
		height: 512,
	},
	image: ogImageUrl("MER Platform — Backend chắc, website nhanh"),
	email: "phuc.pham.dev@gmail.com",
	sameAs: [
		"https://www.fiverr.com/users/baongocmall/portfolio",
		"https://www.facebook.com/subin.subin.90",
	],
	address: {
		"@type": "PostalAddress",
		addressLocality: "Ho Chi Minh City",
		addressCountry: "VN",
	},
	contactPoint: {
		"@type": "ContactPoint",
		telephone: "+84-938-788-091",
		email: "phuc.pham.dev@gmail.com",
		contactType: "sales",
		areaServed: "VN",
		availableLanguage: ["vi", "en"],
	},
	areaServed: "VN",
};

export const websiteJsonLd = {
	"@context": "https://schema.org",
	"@type": "WebSite",
	"@id": WEBSITE_ID,
	name: "MER Platform",
	url: SITE_URL,
	inLanguage: "vi",
	publisher: { "@id": ORGANIZATION_ID },
	potentialAction: {
		"@type": "SearchAction",
		target: {
			"@type": "EntryPoint",
			urlTemplate: `${SITE_URL}/san-pham?q={search_term_string}`,
		},
		"query-input": "required name=search_term_string",
	},
};

export function breadcrumbJsonLd(
	items: { href?: string; label: string }[],
	currentPath?: string,
) {
	return {
		"@context": "https://schema.org",
		"@type": "BreadcrumbList",
		itemListElement: items.map((item, index) => {
			const href =
				item.href ??
				(index === items.length - 1 ? currentPath : undefined);
			return {
				"@type": "ListItem",
				position: index + 1,
				name: item.label,
				...(href ? { item: `${SITE_URL}${href}` } : {}),
			};
		}),
	};
}

export function itemListJsonLd(
	name: string,
	items: { name: string; path: string }[],
) {
	return {
		"@context": "https://schema.org",
		"@type": "ItemList",
		name,
		numberOfItems: items.length,
		itemListElement: items.map((item, index) => ({
			"@type": "ListItem",
			position: index + 1,
			name: item.name,
			url: `${SITE_URL}${item.path}`,
		})),
	};
}

/** CollectionPage wrapping an ItemList, for every listing hub. */
export function collectionJsonLd({
	name,
	description,
	path,
	items,
}: {
	name: string;
	description?: string;
	path: string;
	items: { name: string; path: string }[];
}) {
	return {
		"@context": "https://schema.org",
		"@type": "CollectionPage",
		name,
		...(description ? { description } : {}),
		url: `${SITE_URL}${path}`,
		inLanguage: "vi",
		isPartOf: { "@id": WEBSITE_ID },
		mainEntity: {
			"@type": "ItemList",
			name,
			numberOfItems: items.length,
			itemListElement: items.map((item, index) => ({
				"@type": "ListItem",
				position: index + 1,
				name: item.name,
				url: `${SITE_URL}${item.path}`,
			})),
		},
	};
}

/** WebPage / AboutPage / ContactPage for static pages. */
export function webPageJsonLd({
	type = "WebPage",
	name,
	description,
	path,
}: {
	type?: "WebPage" | "AboutPage" | "ContactPage";
	name: string;
	description?: string;
	path: string;
}) {
	return {
		"@context": "https://schema.org",
		"@type": type,
		name,
		...(description ? { description } : {}),
		url: `${SITE_URL}${path}`,
		inLanguage: "vi",
		isPartOf: { "@id": WEBSITE_ID },
		about: { "@id": ORGANIZATION_ID },
		primaryImageOfPage: ogImageUrl(name),
		dateModified: SITE_MODIFIED_DATE,
	};
}

export function articleJsonLd({
	headline,
	description,
	path,
	datePublished,
	dateModified,
	image,
	section,
}: {
	headline: string;
	description: string;
	path: string;
	datePublished?: string;
	dateModified?: string;
	image?: string;
	section?: string;
}) {
	const published = datePublished ?? SITE_CONTENT_DATE;
	return {
		"@context": "https://schema.org",
		"@type": "Article",
		"@id": `${SITE_URL}${path}#article`,
		headline,
		description,
		inLanguage: "vi",
		mainEntityOfPage: {
			"@type": "WebPage",
			"@id": `${SITE_URL}${path}`,
		},
		author: {
			"@type": "Organization",
			name: "MER Team",
			url: `${SITE_URL}/portfolio`,
		},
		publisher: { "@id": ORGANIZATION_ID },
		datePublished: published,
		dateModified: dateModified ?? SITE_MODIFIED_DATE,
		...(section ? { articleSection: section } : {}),
		// Raster share card: Google Article images must not be SVG.
		image: schemaImageUrl(headline, image, section),
	};
}

export function howToJsonLd({
	name,
	description,
	path,
	steps,
	minutes,
}: {
	name: string;
	description: string;
	path: string;
	steps: string[];
	minutes?: number;
}) {
	return {
		"@context": "https://schema.org",
		"@type": "HowTo",
		name,
		description,
		url: `${SITE_URL}${path}`,
		inLanguage: "vi",
		...(minutes ? { totalTime: `PT${minutes}M` } : {}),
		step: steps.map((text, index) => ({
			"@type": "HowToStep",
			position: index + 1,
			text,
			url: `${SITE_URL}${path}#cac-buoc`,
		})),
	};
}

export function faqJsonLd(items: { question: string; answer: string }[]) {
	return {
		"@context": "https://schema.org",
		"@type": "FAQPage",
		mainEntity: items.map((item) => ({
			"@type": "Question",
			name: item.question,
			acceptedAnswer: { "@type": "Answer", text: item.answer },
		})),
	};
}

/**
 * Reference project-budget window across the published /bang-gia
 * packages (million VND → VND). Modules are deployed inside a
 * project scope, never sold at a fixed per-module price, so the
 * Product offer below declares this whole published range — the
 * same range printed on every module page — instead of inventing
 * a module price, rating or review.
 */
export const PROJECT_BUDGET_VND = {
	low:
		Math.min(...PRICING_PACKAGES.map((pkg) => pkg.budgetMillionVnd[0])) *
		1_000_000,
	high:
		Math.max(...PRICING_PACKAGES.map((pkg) => pkg.budgetMillionVnd[1])) *
		1_000_000,
	offerCount: PRICING_PACKAGES.length,
};

/**
 * A MER module as a Product (additionalType keeps the software
 * nature explicit). Google's Product rich result requires offers,
 * review or aggregateRating; the AggregateOffer carries the real
 * published project-budget range and points at /bang-gia, where
 * the binding quote is issued after a scope survey.
 */
export function productJsonLd({
	name,
	description,
	path,
	sku,
	category,
	features,
}: {
	name: string;
	description: string;
	path: string;
	sku: string;
	category?: string;
	features?: string[];
}) {
	return {
		"@context": "https://schema.org",
		"@type": "Product",
		"@id": `${SITE_URL}${path}#product`,
		name,
		description,
		url: `${SITE_URL}${path}`,
		sku,
		...(category ? { category } : {}),
		additionalType: "https://schema.org/SoftwareApplication",
		brand: { "@type": "Brand", name: "MER Platform" },
		image: ogImageUrl(name),
		...(features?.length
			? {
					additionalProperty: features.map((feature) => ({
						"@type": "PropertyValue",
						name: "Tính năng",
						value: feature,
					})),
				}
			: {}),
		offers: {
			"@type": "AggregateOffer",
			url: `${SITE_URL}/bang-gia`,
			priceCurrency: "VND",
			lowPrice: PROJECT_BUDGET_VND.low,
			highPrice: PROJECT_BUDGET_VND.high,
			offerCount: PROJECT_BUDGET_VND.offerCount,
			availability: "https://schema.org/InStock",
			seller: { "@id": ORGANIZATION_ID },
		},
	};
}

/** Service for an industry pack / solution page. No price is
 *  declared here — budgets are reference ranges on /bang-gia. */
export function serviceJsonLd({
	name,
	description,
	path,
}: {
	name: string;
	description: string;
	path: string;
}) {
	return {
		"@context": "https://schema.org",
		"@type": "Service",
		name,
		description,
		url: `${SITE_URL}${path}`,
		serviceType: name,
		provider: { "@id": ORGANIZATION_ID },
		areaServed: "VN",
		availableLanguage: ["vi", "en"],
	};
}

/**
 * ItemList of the /bang-gia packages as Services. Deliberately no
 * Offer/price: the budgets on that page are reference ranges and
 * the binding quote follows a scope survey.
 */
export function pricingJsonLd(
	packages: { name: string; description: string }[],
) {
	return {
		"@context": "https://schema.org",
		"@type": "ItemList",
		name: "Bảng giá tham khảo MER Platform",
		numberOfItems: packages.length,
		itemListElement: packages.map((item, index) => ({
			"@type": "ListItem",
			position: index + 1,
			item: {
				"@type": "Service",
				name: item.name,
				description: item.description,
				url: `${SITE_URL}/bang-gia`,
				provider: { "@id": ORGANIZATION_ID },
				areaServed: "VN",
			},
		})),
	};
}

/** Portfolio project as CreativeWork — no rating, no invented
 *  client results; only the project name, summary and year shown. */
export function creativeWorkJsonLd({
	name,
	description,
	path,
	year,
	sameAs,
}: {
	name: string;
	description: string;
	path: string;
	year?: string;
	sameAs?: string;
}) {
	return {
		"@context": "https://schema.org",
		"@type": "CreativeWork",
		name,
		description,
		url: `${SITE_URL}${path}`,
		inLanguage: "vi",
		creator: { "@id": ORGANIZATION_ID },
		image: ogImageUrl(name),
		...(year ? { dateCreated: year } : {}),
		...(sameAs ? { sameAs } : {}),
	};
}

export const personJsonLd = {
	"@context": "https://schema.org",
	"@type": "ProfilePage",
	mainEntity: {
		"@type": "Organization",
		name: "MER Team",
		url: `${SITE_URL}/portfolio`,
		image: ogImageUrl("Leader team dev MER — MER Team"),
		address: {
			"@type": "PostalAddress",
			addressLocality: "Ho Chi Minh City",
			addressCountry: "VN",
		},
		sameAs: [
			"https://www.fiverr.com/users/baongocmall/portfolio",
			"https://www.facebook.com/subin.subin.90",
			SITE_URL,
		],
		contactPoint: {
			"@type": "ContactPoint",
			telephone: "+84-938-788-091",
			contactType: "sales",
			availableLanguage: ["vi", "en"],
		},
		knowsAbout: [
			"React",
			"Next.js",
			"Node.js",
			"Laravel",
			"PHP",
			"MySQL",
			"MongoDB",
			"Figma",
			"ERP",
			"E-commerce",
		],
	},
};
