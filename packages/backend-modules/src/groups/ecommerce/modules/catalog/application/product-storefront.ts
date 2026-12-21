import { ApiError } from "@mer/backend-platform"
import {
	GLOBAL_OPTION_TYPES,
	PRODUCT_PUBLISH_STATUSES,
	PRODUCT_REVIEW_STATUSES,
	PRODUCT_SLUG_PATTERN,
	PRODUCT_TAXONOMY_KINDS,
	slugifyProductName,
} from "../domain/product"
import type {
	GlobalOptionType,
	GlobalOptionValue,
	ProductFaq,
	ProductReviewStatus,
	ProductSeo,
	ProductStorefront,
	ProductTaxonomyKind,
	VariationAttribute,
} from "../domain/product"

/**
 * STOREFRONT-01 input validation for the Botble-style product editor.
 * Every helper either returns a cleaned value or throws an ApiError
 * with a stable code; ManageProducts owns the reference checks that
 * need tenant state (slug uniqueness, option/taxonomy/product ids).
 */

function invalid(code: string, message: string): ApiError {
	return new ApiError(code, message, 400)
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value)
}

/**
 * Normalises an editor-supplied permalink: slugifies whatever was
 * typed (so "Áo Thun Đẹp!" becomes "ao-thun-dep") and rejects input
 * with nothing slug-able left.
 */
export function assertProductSlug(value: unknown): string {
	if (typeof value !== "string") {
		throw invalid("INVALID_SLUG", "slug must be a string")
	}
	const slug = slugifyProductName(value)
	if (!PRODUCT_SLUG_PATTERN.test(slug)) {
		throw invalid(
			"INVALID_SLUG",
			"slug must contain letters or digits (e.g. ao-thun-dep)",
		)
	}
	return slug
}

/**
 * Defence-in-depth cleanup for rich-text HTML from the admin editor:
 * drops script-capable elements, inline event handlers and
 * javascript: URLs. The editor is a trusted admin surface; this keeps
 * a pasted snippet from becoming stored XSS on the storefront.
 */
export function sanitizeRichHtml(html: string): string {
	return html
		.replace(
			/<(script|iframe|object|embed|form|link|meta|base|style|title|noscript|template|svg|math)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
			"",
		)
		.replace(
			/<(script|iframe|object|embed|form|link|meta|base|style|title|noscript|template|svg|math)\b[^>]*\/?>/gi,
			"",
		)
		.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
		// Dangerous URL schemes in any URL-bearing attribute, quoted or
		// not, with entity/control-char obfuscation (&#106;avascript:,
		// java&#9;script:, leading whitespace). The old pattern only
		// caught quoted href/src, so <a href=javascript:...> and
		// <button formaction=javascript:...> survived into the admin
		// product page's dangerouslySetInnerHTML.
		.replace(
			/\s(href|src|action|formaction|xlink:href|background|poster|cite|data|ping|manifest|longdesc|usemap|code|codebase|dynsrc|lowsrc)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,
			(match, attr: string, raw: string) => {
				const value = raw
					.replace(/^["']|["']$/g, "")
					.replace(/&#x([0-9a-f]+);?/gi, (_m, hex: string) =>
						String.fromCharCode(parseInt(hex, 16)),
					)
					.replace(/&#(\d+);?/g, (_m, dec: string) =>
						String.fromCharCode(parseInt(dec, 10)),
					)
					.replace(/&Tab;|&NewLine;/gi, "")
					// Browsers strip ASCII whitespace/control chars
					// inside the scheme before navigating.
					.replace(/[\u0000-\u0020\u007f]+/g, "")
					.toLowerCase()
				return /^(javascript|vbscript|data:text\/html|data:application\/xhtml)/.test(
					value,
				)
					? ""
					: match
			},
		)
		// Legacy CSS script vectors in style attributes.
		.replace(
			/\sstyle\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,
			(match, raw: string) =>
				/expression\s*\(|javascript:|vbscript:|behavior\s*:|-moz-binding/i.test(
					raw,
				)
					? ""
					: match,
		)
}

function assertRichText(
	value: unknown,
	field: string,
	maxLength: number,
): string | undefined {
	if (value === undefined) return undefined
	if (typeof value !== "string") {
		throw invalid("INVALID_STOREFRONT", `${field} must be a string`)
	}
	if (value.length > maxLength) {
		throw invalid(
			"INVALID_STOREFRONT",
			`${field} must be at most ${maxLength} characters`,
		)
	}
	const cleaned = sanitizeRichHtml(value).trim()
	return cleaned.length > 0 ? cleaned : undefined
}

function assertPlainText(
	value: unknown,
	field: string,
	maxLength: number,
): string | undefined {
	if (value === undefined) return undefined
	if (typeof value !== "string") {
		throw invalid("INVALID_STOREFRONT", `${field} must be a string`)
	}
	const trimmed = value.trim()
	if (trimmed.length > maxLength) {
		throw invalid(
			"INVALID_STOREFRONT",
			`${field} must be at most ${maxLength} characters`,
		)
	}
	return trimmed.length > 0 ? trimmed : undefined
}

/** Image/media URL: absolute http(s) or a same-site path. */
export function assertMediaUrl(value: unknown, field: string): string {
	if (typeof value !== "string" || value.trim().length === 0) {
		throw invalid("INVALID_IMAGE_URL", `${field} must be an image URL`)
	}
	const url = value.trim()
	if (url.length > 2048) {
		throw invalid("INVALID_IMAGE_URL", `${field} URL is too long`)
	}
	if (url.startsWith("/") && !url.startsWith("//")) return url
	try {
		const parsed = new URL(url)
		if (parsed.protocol === "http:" || parsed.protocol === "https:") {
			return url
		}
	} catch {
		// fall through to the error below
	}
	throw invalid(
		"INVALID_IMAGE_URL",
		`${field} must be an http/https URL or a site path`,
	)
}

function assertOptionalMediaUrl(
	value: unknown,
	field: string,
): string | undefined {
	if (value === undefined || value === null || value === "") return undefined
	return assertMediaUrl(value, field)
}

/** Deduplicated id list (order preserved), bounded like every editor list. */
function assertIdList(value: unknown, field: string): string[] | undefined {
	if (value === undefined) return undefined
	if (!Array.isArray(value)) {
		throw invalid("INVALID_STOREFRONT", `${field} must be an array of ids`)
	}
	if (value.length > 100) {
		throw invalid(
			"INVALID_STOREFRONT",
			`${field} accepts at most 100 entries`,
		)
	}
	const seen = new Set<string>()
	const ids: string[] = []
	for (const entry of value) {
		if (typeof entry !== "string" || entry.trim().length === 0) {
			throw invalid(
				"INVALID_STOREFRONT",
				`${field} entries must be non-empty id strings`,
			)
		}
		const id = entry.trim()
		if (!seen.has(id)) {
			seen.add(id)
			ids.push(id)
		}
	}
	return ids
}

function assertFaqs(value: unknown): ProductFaq[] | undefined {
	if (value === undefined) return undefined
	if (!Array.isArray(value)) {
		throw invalid("INVALID_FAQ", "storefront.faqs must be an array")
	}
	if (value.length > 50) {
		throw invalid("INVALID_FAQ", "storefront.faqs accepts at most 50 entries")
	}
	return value.map((entry, index) => {
		if (!isRecord(entry)) {
			throw invalid("INVALID_FAQ", `storefront.faqs[${index}] must be an object`)
		}
		const question = assertPlainText(
			entry.question,
			`storefront.faqs[${index}].question`,
			500,
		)
		const answer = assertRichText(
			entry.answer,
			`storefront.faqs[${index}].answer`,
			10000,
		)
		if (!question || !answer) {
			throw invalid(
				"INVALID_FAQ",
				`storefront.faqs[${index}] needs both a question and an answer`,
			)
		}
		return { question, answer }
	})
}

function assertSeo(value: unknown): ProductSeo | undefined {
	if (value === undefined) return undefined
	if (!isRecord(value)) {
		throw invalid("INVALID_SEO", "storefront.seo must be an object")
	}
	if (value.index !== undefined && typeof value.index !== "boolean") {
		throw invalid("INVALID_SEO", "storefront.seo.index must be true or false")
	}
	const seo: ProductSeo = {
		title: assertPlainText(value.title, "storefront.seo.title", 255),
		description: assertPlainText(
			value.description,
			"storefront.seo.description",
			500,
		),
		image: assertOptionalMediaUrl(value.image, "storefront.seo.image"),
		index: value.index as boolean | undefined,
	}
	return Object.values(seo).some((entry) => entry !== undefined)
		? seo
		: undefined
}

/** Variation attribute definitions, shared by the profile and generate. */
export function assertVariationAttributes(
	value: unknown,
	field = "storefront.variationAttributes",
): VariationAttribute[] | undefined {
	if (value === undefined) return undefined
	if (!Array.isArray(value)) {
		throw invalid("INVALID_VARIATION_ATTRIBUTES", `${field} must be an array`)
	}
	if (value.length > 10) {
		throw invalid(
			"INVALID_VARIATION_ATTRIBUTES",
			`${field} accepts at most 10 attributes`,
		)
	}
	const seenNames = new Set<string>()
	return value.map((entry, index) => {
		if (!isRecord(entry)) {
			throw invalid(
				"INVALID_VARIATION_ATTRIBUTES",
				`${field}[${index}] must be an object`,
			)
		}
		const name = assertPlainText(entry.name, `${field}[${index}].name`, 100)
		if (!name) {
			throw invalid(
				"INVALID_VARIATION_ATTRIBUTES",
				`${field}[${index}].name is required`,
			)
		}
		const nameKey = name.toLowerCase()
		if (seenNames.has(nameKey)) {
			throw invalid(
				"INVALID_VARIATION_ATTRIBUTES",
				`Duplicate variation attribute: ${name}`,
			)
		}
		seenNames.add(nameKey)
		if (!Array.isArray(entry.values) || entry.values.length === 0) {
			throw invalid(
				"INVALID_VARIATION_ATTRIBUTES",
				`${field}[${index}].values must be a non-empty array`,
			)
		}
		if (entry.values.length > 50) {
			throw invalid(
				"INVALID_VARIATION_ATTRIBUTES",
				`${field}[${index}].values accepts at most 50 values`,
			)
		}
		const seenValues = new Set<string>()
		const values: string[] = []
		for (const raw of entry.values) {
			const cleaned = assertPlainText(
				raw,
				`${field}[${index}].values`,
				100,
			)
			if (!cleaned) {
				throw invalid(
					"INVALID_VARIATION_ATTRIBUTES",
					`${field}[${index}].values entries must be non-empty`,
				)
			}
			const key = cleaned.toLowerCase()
			if (!seenValues.has(key)) {
				seenValues.add(key)
				values.push(cleaned)
			}
		}
		return { name, values }
	})
}

/**
 * Validates and cleans a whole storefront profile. The editor always
 * sends the complete profile, so a provided profile replaces the
 * stored one (clearing a field in the editor clears it here).
 */
export function assertStorefront(
	value: unknown,
): ProductStorefront | undefined {
	if (value === undefined) return undefined
	if (!isRecord(value)) {
		throw invalid("INVALID_STOREFRONT", "storefront must be an object")
	}
	if (
		value.publishStatus !== undefined &&
		!PRODUCT_PUBLISH_STATUSES.includes(
			value.publishStatus as (typeof PRODUCT_PUBLISH_STATUSES)[number],
		)
	) {
		throw invalid(
			"INVALID_PUBLISH_STATUS",
			`storefront.publishStatus must be one of: ${PRODUCT_PUBLISH_STATUSES.join(", ")}`,
		)
	}
	if (
		value.isFeatured !== undefined &&
		typeof value.isFeatured !== "boolean"
	) {
		throw invalid("INVALID_STOREFRONT", "storefront.isFeatured must be true or false")
	}
	if (
		value.isNewUntil !== undefined &&
		value.isNewUntil !== null &&
		(typeof value.isNewUntil !== "number" ||
			!Number.isFinite(value.isNewUntil) ||
			value.isNewUntil <= 0)
	) {
		throw invalid(
			"INVALID_STOREFRONT",
			"storefront.isNewUntil must be an epoch-millisecond timestamp",
		)
	}
	let galleryImages: string[] | undefined
	if (value.galleryImages !== undefined) {
		if (!Array.isArray(value.galleryImages)) {
			throw invalid(
				"INVALID_STOREFRONT",
				"storefront.galleryImages must be an array of image URLs",
			)
		}
		if (value.galleryImages.length > 30) {
			throw invalid(
				"INVALID_STOREFRONT",
				"storefront.galleryImages accepts at most 30 images",
			)
		}
		galleryImages = [
			...new Set(
				value.galleryImages.map((entry, index) =>
					assertMediaUrl(entry, `storefront.galleryImages[${index}]`),
				),
			),
		]
	}
	const profile: ProductStorefront = {
		publishStatus: value.publishStatus as
			| ProductStorefront["publishStatus"]
			| undefined,
		description: assertRichText(
			value.description,
			"storefront.description",
			20000,
		),
		content: assertRichText(value.content, "storefront.content", 200000),
		isFeatured: value.isFeatured as boolean | undefined,
		isNewUntil:
			value.isNewUntil === null
				? undefined
				: (value.isNewUntil as number | undefined),
		categoryIds: assertIdList(value.categoryIds, "storefront.categoryIds"),
		collectionIds: assertIdList(
			value.collectionIds,
			"storefront.collectionIds",
		),
		labelIds: assertIdList(value.labelIds, "storefront.labelIds"),
		tagIds: assertIdList(value.tagIds, "storefront.tagIds"),
		taxIds: assertIdList(value.taxIds, "storefront.taxIds"),
		optionIds: assertIdList(value.optionIds, "storefront.optionIds"),
		featuredImage: assertOptionalMediaUrl(
			value.featuredImage,
			"storefront.featuredImage",
		),
		galleryImages,
		relatedProductIds: assertIdList(
			value.relatedProductIds,
			"storefront.relatedProductIds",
		),
		upSellProductIds: assertIdList(
			value.upSellProductIds,
			"storefront.upSellProductIds",
		),
		crossSellProductIds: assertIdList(
			value.crossSellProductIds,
			"storefront.crossSellProductIds",
		),
		faqs: assertFaqs(value.faqs),
		seo: assertSeo(value.seo),
		variationAttributes: assertVariationAttributes(
			value.variationAttributes,
		),
	}
	return profile
}

// ── Global options / taxonomy / reviews ─────────────────────────────

export interface GlobalOptionInput {
	name?: unknown
	optionType?: unknown
	required?: unknown
	values?: unknown
}

export function assertGlobalOption(input: GlobalOptionInput): {
	name: string
	optionType: GlobalOptionType
	required: boolean
	values: GlobalOptionValue[]
} {
	const name = assertPlainText(input?.name, "name", 150)
	if (!name) throw invalid("INVALID_OPTION", "name is required")
	if (
		!GLOBAL_OPTION_TYPES.includes(input?.optionType as GlobalOptionType)
	) {
		throw invalid(
			"INVALID_OPTION",
			`optionType must be one of: ${GLOBAL_OPTION_TYPES.join(", ")}`,
		)
	}
	const optionType = input.optionType as GlobalOptionType
	if (input.required !== undefined && typeof input.required !== "boolean") {
		throw invalid("INVALID_OPTION", "required must be true or false")
	}
	const isChoice =
		optionType === "dropdown" ||
		optionType === "radio" ||
		optionType === "checkbox"
	if (!isChoice) {
		return { name, optionType, required: input.required === true, values: [] }
	}
	if (!Array.isArray(input.values) || input.values.length === 0) {
		throw invalid(
			"INVALID_OPTION",
			`values is required for ${optionType} options`,
		)
	}
	if (input.values.length > 100) {
		throw invalid("INVALID_OPTION", "values accepts at most 100 entries")
	}
	const seen = new Set<string>()
	const values = input.values.map((entry, index) => {
		if (!isRecord(entry)) {
			throw invalid("INVALID_OPTION", `values[${index}] must be an object`)
		}
		const label = assertPlainText(entry.label, `values[${index}].label`, 150)
		if (!label) {
			throw invalid("INVALID_OPTION", `values[${index}].label is required`)
		}
		const key = label.toLowerCase()
		if (seen.has(key)) {
			throw invalid("INVALID_OPTION", `Duplicate option value: ${label}`)
		}
		seen.add(key)
		const priceDelta = entry.priceDelta ?? 0
		if (
			typeof priceDelta !== "number" ||
			!Number.isInteger(priceDelta) ||
			Math.abs(priceDelta) > 1_000_000_000_000
		) {
			throw invalid(
				"INVALID_OPTION",
				`values[${index}].priceDelta must be an integer amount (VND)`,
			)
		}
		return { label, priceDelta }
	})
	return { name, optionType, required: input.required === true, values }
}

export function assertTaxonomyKind(value: unknown): ProductTaxonomyKind {
	if (!PRODUCT_TAXONOMY_KINDS.includes(value as ProductTaxonomyKind)) {
		throw invalid(
			"INVALID_TAXONOMY_KIND",
			`kind must be one of: ${PRODUCT_TAXONOMY_KINDS.join(", ")}`,
		)
	}
	return value as ProductTaxonomyKind
}

export interface TaxonomyItemInput {
	name?: unknown
	slug?: unknown
	description?: unknown
	rate?: unknown
	color?: unknown
	/** Categories: parent category id or slug ("" = root). */
	parentId?: unknown
	parentSlug?: unknown
	pillar?: unknown
	sortOrder?: unknown
	seoTitle?: unknown
	seoDescription?: unknown
	image?: unknown
	/** Attributes: known values. */
	values?: unknown
}

export function assertTaxonomyItem(
	kind: ProductTaxonomyKind,
	input: TaxonomyItemInput,
): {
	name: string
	slug: string
	description?: string
	rate?: number
	color?: string
	parentRef?: string
	pillar?: string
	sortOrder?: number
	seoTitle?: string
	seoDescription?: string
	image?: string
	values?: string[]
} {
	const name = assertPlainText(input?.name, "name", 150)
	if (!name) throw invalid("INVALID_TAXONOMY", "name is required")
	const slug =
		input?.slug === undefined || input.slug === ""
			? slugifyProductName(name)
			: assertProductSlug(input.slug)
	if (!PRODUCT_SLUG_PATTERN.test(slug)) {
		throw invalid("INVALID_TAXONOMY", "name must contain letters or digits")
	}
	let rate: number | undefined
	if (kind === "taxes") {
		if (
			typeof input?.rate !== "number" ||
			!Number.isFinite(input.rate) ||
			input.rate < 0 ||
			input.rate > 100
		) {
			throw invalid("INVALID_TAXONOMY", "rate must be a percent between 0 and 100")
		}
		rate = input.rate
	}
	let color: string | undefined
	if (input?.color !== undefined && input.color !== "") {
		if (
			typeof input.color !== "string" ||
			!/^#[0-9a-fA-F]{6}$/.test(input.color.trim())
		) {
			throw invalid("INVALID_TAXONOMY", "color must be a #rrggbb hex colour")
		}
		color = input.color.trim().toLowerCase()
	}
	const parentRaw =
		typeof input?.parentSlug === "string" && input.parentSlug.trim()
			? input.parentSlug.trim()
			: typeof input?.parentId === "string"
				? input.parentId.trim()
				: undefined
	const pillar =
		input?.pillar === undefined || input.pillar === ""
			? undefined
			: assertPlainText(input.pillar, "pillar", 30)
	if (pillar !== undefined && !["tech", "market", "platform"].includes(pillar)) {
		throw invalid("INVALID_TAXONOMY", "pillar must be tech, market or platform")
	}
	let sortOrder: number | undefined
	if (input?.sortOrder !== undefined && input.sortOrder !== "") {
		const value = Number(input.sortOrder)
		if (!Number.isInteger(value) || value < 0 || value > 100000) {
			throw invalid("INVALID_TAXONOMY", "sortOrder must be a non-negative integer")
		}
		sortOrder = value
	}
	let values: string[] | undefined
	if (input?.values !== undefined) {
		if (!Array.isArray(input.values) || input.values.length > 200) {
			throw invalid("INVALID_TAXONOMY", "values must be an array of at most 200 entries")
		}
		values = [
			...new Set(
				input.values.map((entry, index) => {
					const cleaned = assertPlainText(entry, `values[${index}]`, 150)
					if (!cleaned) throw invalid("INVALID_TAXONOMY", `values[${index}] is required`)
					return cleaned
				}),
			),
		]
	}
	return {
		name,
		slug,
		description: assertPlainText(input?.description, "description", 1000),
		rate,
		color,
		parentRef: parentRaw === "" ? undefined : parentRaw,
		pillar,
		sortOrder,
		seoTitle: assertPlainText(input?.seoTitle, "seoTitle", 300),
		seoDescription: assertPlainText(input?.seoDescription, "seoDescription", 1000),
		image: assertOptionalMediaUrl(input?.image, "image"),
		values,
	}
}

export interface ProductReviewInput {
	authorName?: unknown
	authorEmail?: unknown
	rating?: unknown
	title?: unknown
	content?: unknown
	status?: unknown
}

export function assertProductReview(input: ProductReviewInput): {
	authorName: string
	authorEmail?: string
	rating: number
	title?: string
	content: string
	status: ProductReviewStatus
} {
	const authorName = assertPlainText(input?.authorName, "authorName", 150)
	if (!authorName) throw invalid("INVALID_REVIEW", "authorName is required")
	let authorEmail: string | undefined
	if (input?.authorEmail !== undefined && input.authorEmail !== "") {
		if (
			typeof input.authorEmail !== "string" ||
			!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.authorEmail.trim())
		) {
			throw invalid("INVALID_REVIEW", "authorEmail must be a valid email")
		}
		authorEmail = input.authorEmail.trim().toLowerCase()
	}
	if (
		typeof input?.rating !== "number" ||
		!Number.isInteger(input.rating) ||
		input.rating < 1 ||
		input.rating > 5
	) {
		throw invalid("INVALID_REVIEW", "rating must be an integer between 1 and 5")
	}
	const content = assertPlainText(input?.content, "content", 5000)
	if (!content) throw invalid("INVALID_REVIEW", "content is required")
	if (
		input?.status !== undefined &&
		!PRODUCT_REVIEW_STATUSES.includes(input.status as ProductReviewStatus)
	) {
		throw invalid(
			"INVALID_REVIEW",
			`status must be one of: ${PRODUCT_REVIEW_STATUSES.join(", ")}`,
		)
	}
	return {
		authorName,
		authorEmail,
		rating: input.rating,
		title: assertPlainText(input?.title, "title", 255),
		content,
		status: (input?.status as ProductReviewStatus | undefined) ?? "pending",
	}
}
