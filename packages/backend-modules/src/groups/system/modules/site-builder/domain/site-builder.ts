/**
 * Site & Theme Engine domain (SITE-01/02/05/07).
 *
 * One MER runs many customer websites: each Site belongs to a tenant,
 * owns its domains (unique across the whole platform), carries the
 * module set enabled for it, its branding and its theme tokens. The
 * admin is shared; only the per-customer frontend (built from Figma)
 * differs, and it consumes the theme tokens / CSS variables and the
 * Figma handover contract defined here.
 */

export type SiteStatus = "draft" | "published" | "suspended";

export interface SiteBranding {
	appName?: string;
	logoUrl?: string;
}

export interface ThemeColors {
	primary: string;
	accent: string;
	background: string;
	text: string;
}

/** Theme tokens a Figma design maps onto (SITE-02). */
export interface ThemeTokens {
	colors: ThemeColors;
	fontFamily: string;
	/** Base font size in px, 12–24. */
	fontSizeBase: number;
	/** Corner radius in px, 0–64. */
	radius: number;
	/** Spacing unit in px, 2–16. */
	spacingUnit: number;
}

export interface Site {
	id: string;
	tenantId: string;
	/** Slug, unique within the tenant. */
	code: string;
	name: string;
	/** Normalized hostnames, unique across ALL tenants. */
	domains: string[];
	primaryDomain: string;
	locale: string;
	timezone: string;
	branding: SiteBranding;
	status: SiteStatus;
	/** Module slugs enabled for this site (validated vs registry). */
	modules: string[];
	theme: ThemeTokens;
	createdAt: number;
	updatedAt: number;
}

export const DEFAULT_THEME: ThemeTokens = {
	colors: {
		primary: "#405189",
		accent: "#0ab39c",
		background: "#ffffff",
		text: "#212529",
	},
	fontFamily: "Inter, system-ui, sans-serif",
	fontSizeBase: 16,
	radius: 8,
	spacingUnit: 8,
};

/** CSS variables a frontend applies from the theme tokens. */
export function themeCssVariables(
	theme: ThemeTokens,
): Record<string, string> {
	return {
		"--mer-color-primary": theme.colors.primary,
		"--mer-color-accent": theme.colors.accent,
		"--mer-color-background": theme.colors.background,
		"--mer-color-text": theme.colors.text,
		"--mer-font-family": theme.fontFamily,
		"--mer-font-size-base": `${theme.fontSizeBase}px`,
		"--mer-radius": `${theme.radius}px`,
		"--mer-spacing-unit": `${theme.spacingUnit}px`,
	};
}

/** Standard breakpoints every MER frontend implements (SITE-05). */
export const FIGMA_BREAKPOINTS = [
	{ name: "mobile", minWidth: 0, maxWidth: 767 },
	{ name: "tablet", minWidth: 768, maxWidth: 1199 },
	{ name: "desktop", minWidth: 1200, maxWidth: null },
] as const;

/**
 * Component map of the Figma handover contract: each standard block
 * and the data it needs from MER (via Headless API once HEAD lands).
 */
export const FIGMA_COMPONENT_MAP = [
	{
		component: "header",
		data: ["site.branding", "site.theme", "menus.main", "site.locale"],
	},
	{ component: "hero", data: ["blocks.hero", "media.featured"] },
	{
		component: "list",
		data: ["entries[]", "pagination", "filters", "categories[]"],
	},
	{
		component: "detail",
		data: ["entry", "entry.media[]", "entries.related[]", "seo"],
	},
	{
		component: "form",
		data: ["form.fields[]", "form.validation", "form.submitEndpoint"],
	},
	{ component: "footer", data: ["menus.footer", "site.branding", "site.domains"] },
] as const;

/** Acceptance checklist for a Figma-built frontend (SITE-05). */
export const FIGMA_ACCEPTANCE_CHECKLIST: readonly string[] = [
	"Giao diện khớp Figma ở cả 3 breakpoint mobile/tablet/desktop",
	"Màu, font, bo góc, khoảng cách lấy từ CSS variables --mer-* của theme, không hard-code",
	"Logo và tên ứng dụng lấy từ branding của site",
	"Dữ liệu hiển thị lấy từ API của MER (seed thật), không mock ở frontend",
	"Trạng thái rỗng, đang tải và lỗi đều có giao diện",
	"SEO cơ bản: title, meta description, slug và dữ liệu cấu trúc theo trang",
	"Tốc độ: ảnh có kích thước phù hợp, không chặn hiển thị nội dung chính",
];
