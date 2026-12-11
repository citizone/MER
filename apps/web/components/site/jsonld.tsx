/**
 * JSON-LD structured data (schema.org) rendered into the static HTML.
 * Only real, verifiable facts are declared: no invented ratings,
 * reviews, prices or legal-entity details.
 */
import { SITE_URL } from "./seo";

export function JsonLd({ data }: { data: Record<string, unknown> }) {
	return (
		<script
			type="application/ld+json"
			dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
		/>
	);
}

export const organizationJsonLd = {
	"@context": "https://schema.org",
	"@type": "Organization",
	name: "MER Platform",
	url: SITE_URL,
	logo: `${SITE_URL}/images/mer-badge.svg`,
	email: "phuc.pham.dev@gmail.com",
	sameAs: [
		"https://www.fiverr.com/users/baongocmall/portfolio",
		"https://www.facebook.com/subin.subin.90",
	],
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
	name: "MER Platform",
	url: SITE_URL,
	inLanguage: ["vi", "en"],
	publisher: { "@type": "Organization", name: "MER Platform" },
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
) {
	return {
		"@context": "https://schema.org",
		"@type": "BreadcrumbList",
		itemListElement: items.map((item, index) => ({
			"@type": "ListItem",
			position: index + 1,
			name: item.label,
			...(item.href ? { item: `${SITE_URL}${item.href}` } : {}),
		})),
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

export function articleJsonLd({
	headline,
	description,
	path,
	datePublished,
	image,
}: {
	headline: string;
	description: string;
	path: string;
	datePublished?: string;
	image?: string;
}) {
	return {
		"@context": "https://schema.org",
		"@type": "Article",
		headline,
		description,
		inLanguage: "vi",
		mainEntityOfPage: `${SITE_URL}${path}`,
		author: { "@type": "Organization", name: "MER Platform" },
		publisher: {
			"@type": "Organization",
			name: "MER Platform",
			logo: {
				"@type": "ImageObject",
				url: `${SITE_URL}/images/mer-badge.svg`,
			},
		},
		...(datePublished ? { datePublished } : {}),
		...(image ? { image: `${SITE_URL}${image}` } : {}),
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

export function softwareJsonLd({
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
		"@type": "SoftwareApplication",
		name,
		description,
		url: `${SITE_URL}${path}`,
		applicationCategory: "BusinessApplication",
		operatingSystem: "Web",
		inLanguage: ["vi", "en"],
		author: { "@type": "Organization", name: "MER Platform" },
	};
}

export const personJsonLd = {
	"@context": "https://schema.org",
	"@type": "ProfilePage",
	mainEntity: {
		"@type": "Person",
		name: "PHAM PHUC DEV",
		jobTitle: "Tech Lead and Custom Web App Developer",
		url: `${SITE_URL}/portfolio`,
		image: `${SITE_URL}/images/mer-leader-og-illustration.svg`,
		email: "phuc.pham.dev@gmail.com",
		worksFor: { "@type": "Organization", name: "MER Platform" },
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
			email: "phuc.pham.dev@gmail.com",
			contactType: "sales",
			availableLanguage: ["vi", "en"],
		},
		knowsAbout: [
			"React",
			"Next.js",
			"Node.js",
			"Laravel",
			"PHP",
			"WordPress",
			"WooCommerce",
			"MySQL",
			"MongoDB",
			"Figma",
			"ERP",
			"E-commerce",
		],
	},
};
