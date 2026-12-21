import { escapeXml, joinUrl } from "./xml";
import { formatPrice } from "./metadata";
import type { Availability, PublishedProduct } from "./published-product";

/**
 * Google Merchant Center feed (SEO-08): an RSS 2.0 document with the
 * `g:` namespace. Only published products with every required attribute
 * are emitted; products missing a required attribute are reported per
 * product and skipped, so one bad record never blocks the whole feed.
 * Availability values follow the current Merchant spec tokens.
 */
export const MERCHANT_AVAILABILITY: Record<Availability, string> = {
	in_stock: "in_stock",
	out_of_stock: "out_of_stock",
	preorder: "preorder",
	backorder: "backorder",
};

export interface MerchantItemProblem {
	productId: string;
	slug: string;
	errors: string[];
}

/** Required-attribute validation for one feed item (SEO-08). */
export function validateMerchantItem(product: PublishedProduct): string[] {
	const errors: string[] = [];
	if (!product.sku?.trim()) errors.push("id (sku) is required");
	else if (product.sku.trim().length > 50)
		errors.push("id (sku) exceeds 50 characters");
	if (!product.name.trim()) errors.push("title is required");
	else if (product.name.trim().length > 150)
		errors.push("title exceeds 150 characters");
	if (
		(product.description ?? product.seoDescription ?? "").trim().length > 5000
	)
		errors.push("description exceeds 5000 characters");
	if (!(product.availability in MERCHANT_AVAILABILITY))
		errors.push("availability is not a Merchant availability value");
	if (!(product.description ?? product.seoDescription)?.trim())
		errors.push("description is required");
	if (!product.slug.trim()) errors.push("link is required (missing slug)");
	if (product.images.length === 0 || !product.images[0]?.url)
		errors.push("image_link is required");
	if (!Number.isFinite(product.price.amount) || !(product.price.amount > 0))
		errors.push("price must be a finite number greater than 0");
	if (!/^[A-Z]{3}$/.test(product.price.currency?.trim() ?? ""))
		errors.push("price currency must be an ISO 4217 code");
	if (!product.brand?.trim()) errors.push("brand is required");
	if (!product.gtin?.trim() && !product.mpn?.trim())
		errors.push("gtin or mpn is required");
	return errors;
}

export interface MerchantFeedResult {
	xml: string;
	generatedAt: number;
	includedProductIds: string[];
	problems: MerchantItemProblem[];
}

export function generateGoogleMerchantFeed(
	products: readonly PublishedProduct[],
	input: { baseUrl: string; storefrontName: string; generatedAt?: number },
): MerchantFeedResult {
	const generatedAt = input.generatedAt ?? Date.now();
	const problems: MerchantItemProblem[] = [];
	const includedProductIds: string[] = [];
	const items: string[] = [];
	const seenIds = new Set<string>();

	for (const product of products) {
		if (product.status !== "published") continue;
		const errors = validateMerchantItem(product);
		if (errors.length === 0 && seenIds.has(product.sku.trim())) {
			errors.push("duplicate id (sku) in feed");
		}
		if (errors.length > 0) {
			problems.push({
				productId: product.id,
				slug: product.slug,
				errors,
			});
			continue;
		}
		seenIds.add(product.sku.trim());
		includedProductIds.push(product.id);
		const link = joinUrl(input.baseUrl, `/products/${product.slug}`);
		const parts = [
			"<item>",
			`<g:id>${escapeXml(product.sku)}</g:id>`,
			`<title>${escapeXml(product.name)}</title>`,
			`<description>${escapeXml((product.description ?? product.seoDescription ?? "").trim())}</description>`,
			`<link>${escapeXml(link)}</link>`,
			`<g:image_link>${escapeXml(product.images[0]!.url)}</g:image_link>`,
		];
		for (const extra of product.images.slice(1)) {
			parts.push(
				`<g:additional_image_link>${escapeXml(extra.url)}</g:additional_image_link>`,
			);
		}
		parts.push(
			`<g:availability>${MERCHANT_AVAILABILITY[product.availability]}</g:availability>`,
			`<g:price>${escapeXml(formatPrice(product.price.amount, product.price.currency))}</g:price>`,
			"<g:condition>new</g:condition>",
			`<g:brand>${escapeXml((product.brand as string).trim())}</g:brand>`,
		);
		if (product.gtin?.trim())
			parts.push(`<g:gtin>${escapeXml(product.gtin.trim())}</g:gtin>`);
		else if (product.mpn?.trim())
			parts.push(`<g:mpn>${escapeXml(product.mpn.trim())}</g:mpn>`);
		parts.push("</item>");
		items.push(parts.join(""));
	}

	const xml = [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
		"<channel>",
		`<title>${escapeXml(input.storefrontName)}</title>`,
		`<link>${escapeXml(input.baseUrl)}</link>`,
		`<description>Product feed generated at ${new Date(generatedAt).toISOString()}</description>`,
		...items,
		"</channel>",
		"</rss>",
	].join("\n");

	return { xml, generatedAt, includedProductIds, problems };
}
