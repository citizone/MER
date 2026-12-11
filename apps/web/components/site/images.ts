/**
 * Image assignments for the public MER Platform site (apps/web).
 *
 * Every visual on the site resolves through this file: category cards,
 * example blueprints, article covers/inline images, product (module)
 * cards, the home gallery and the hero/about/contact/process visuals.
 * Components should render `src` with `alt={t(altKey)}` so the alt text
 * follows the visitor language (keys live in ../landing/locales.ts,
 * prefix mer.landing.imgAlt* / mer.landing.imgCap*).
 *
 * HOW TO SWAP AN IMAGE LATER
 * - Same subject, new artwork: replace the file in apps/web/public/images/
 *   keeping the same name; nothing here changes.
 * - Different subject for one slot: point that map entry at another
 *   IMG_* constant below (or add a new constant + alt keys in both
 *   languages), keeping the entry's slug key untouched.
 * - New category/example/article slug in content.ts: add one entry to
 *   each relevant map. Until then `lookupImage` falls back to the hero
 *   poster so a missing entry never renders a broken image.
 * - The artwork files are SVG wrappers around an embedded 800x600 JPEG
 *   (the push route cannot carry binaries yet); when a plain .jpg route
 *   exists, only the path constants below need their extension changed.
 */
import type { LandingKey } from "../landing/locales";

export interface SiteImage {
	src: string;
	/** Landing dictionary key; render with t(altKey). */
	altKey: LandingKey;
}

/* ---------------- Path constants (apps/web/public/images/) ---------------- */

export const IMG_RETAIL_POS = "/images/mer-img-retail-pos.svg";
export const IMG_WAREHOUSE = "/images/mer-img-warehouse.svg";
export const IMG_ECOMMERCE_PACKING = "/images/mer-img-ecommerce-packing.svg";
export const IMG_QR_PAYMENT = "/images/mer-img-qr-payment.svg";
export const IMG_COSMETICS = "/images/mer-img-cosmetics.svg";
export const IMG_REAL_ESTATE = "/images/mer-img-real-estate.svg";
export const IMG_NEWSROOM = "/images/mer-img-newsroom.svg";
export const IMG_CLASSIFIEDS = "/images/mer-img-classifieds.svg";
export const IMG_CAFE_FNB = "/images/mer-img-cafe-fnb.svg";
export const IMG_FASHION_BOUTIQUE = "/images/mer-img-fashion-boutique.svg";
export const IMG_DELIVERY = "/images/mer-img-delivery.svg";
export const IMG_MINI_SUPERMARKET = "/images/mer-img-mini-supermarket.svg";
export const IMG_DESIGN_FIGMA = "/images/mer-img-design-figma.svg";
export const IMG_BACKEND_SERVER = "/images/mer-img-backend-server.svg";
export const IMG_ERP_DASHBOARD = "/images/mer-img-erp-dashboard.svg";
export const IMG_HANDOVER = "/images/mer-img-handover.svg";
export const IMG_POSTER_BACKEND = "/images/mer-poster-backend.svg";
export const IMG_POSTER_LAUNCH = "/images/mer-poster-launch.svg";

/* ---------------- Named images (src + alt key) ---------------- */

export const imageRetailPos: SiteImage = {
	src: IMG_RETAIL_POS,
	altKey: "mer.landing.imgAltRetailPos",
};
export const imageWarehouse: SiteImage = {
	src: IMG_WAREHOUSE,
	altKey: "mer.landing.imgAltWarehouse",
};
export const imageEcommercePacking: SiteImage = {
	src: IMG_ECOMMERCE_PACKING,
	altKey: "mer.landing.imgAltEcommercePacking",
};
export const imageQrPayment: SiteImage = {
	src: IMG_QR_PAYMENT,
	altKey: "mer.landing.imgAltQrPayment",
};
export const imageCosmetics: SiteImage = {
	src: IMG_COSMETICS,
	altKey: "mer.landing.imgAltCosmetics",
};
export const imageRealEstate: SiteImage = {
	src: IMG_REAL_ESTATE,
	altKey: "mer.landing.imgAltRealEstate",
};
export const imageNewsroom: SiteImage = {
	src: IMG_NEWSROOM,
	altKey: "mer.landing.imgAltNewsroom",
};
export const imageClassifieds: SiteImage = {
	src: IMG_CLASSIFIEDS,
	altKey: "mer.landing.imgAltClassifieds",
};
export const imageCafeFnb: SiteImage = {
	src: IMG_CAFE_FNB,
	altKey: "mer.landing.imgAltCafeFnb",
};
export const imageFashionBoutique: SiteImage = {
	src: IMG_FASHION_BOUTIQUE,
	altKey: "mer.landing.imgAltFashionBoutique",
};
export const imageDelivery: SiteImage = {
	src: IMG_DELIVERY,
	altKey: "mer.landing.imgAltDelivery",
};
export const imageMiniSupermarket: SiteImage = {
	src: IMG_MINI_SUPERMARKET,
	altKey: "mer.landing.imgAltMiniSupermarket",
};
export const imageDesignFigma: SiteImage = {
	src: IMG_DESIGN_FIGMA,
	altKey: "mer.landing.imgAltDesignFigma",
};
export const imageBackendServer: SiteImage = {
	src: IMG_BACKEND_SERVER,
	altKey: "mer.landing.imgAltBackendServer",
};
export const imageErpDashboard: SiteImage = {
	src: IMG_ERP_DASHBOARD,
	altKey: "mer.landing.imgAltErpDashboard",
};
export const imageHandover: SiteImage = {
	src: IMG_HANDOVER,
	altKey: "mer.landing.imgAltHandover",
};
export const imagePosterBackend: SiteImage = {
	src: IMG_POSTER_BACKEND,
	altKey: "mer.landing.imgAltPosterBackend",
};
export const imagePosterLaunch: SiteImage = {
	src: IMG_POSTER_LAUNCH,
	altKey: "mer.landing.imgAltPosterLaunch",
};

/** All 18 visuals (16 photos + 2 posters), in rotation order. */
export const ALL_SITE_IMAGES: readonly SiteImage[] = [
	imageRetailPos,
	imageWarehouse,
	imageEcommercePacking,
	imageQrPayment,
	imageCosmetics,
	imageRealEstate,
	imageNewsroom,
	imageClassifieds,
	imageCafeFnb,
	imageFashionBoutique,
	imageDelivery,
	imageMiniSupermarket,
	imageDesignFigma,
	imageBackendServer,
	imageErpDashboard,
	imageHandover,
	imagePosterBackend,
	imagePosterLaunch,
];

/* ---------------- Page-level visuals ---------------- */

/** Home hero keeps the backend poster for brand recognition. */
export const heroImage: SiteImage = imagePosterBackend;
/** About page: team handing over the finished website to the client. */
export const aboutImage: SiteImage = imageHandover;
/** Contact page: same handover scene, meet-the-team feel. */
export const contactImage: SiteImage = imageHandover;
/** Process section: design review around the Figma file. */
export const processImage: SiteImage = imageDesignFigma;
/** Launch/CTA band: the launch poster. */
export const launchImage: SiteImage = imagePosterLaunch;

/* ---------------- Solution categories (content.ts CATEGORIES) ---------------- */

export const categoryImage: Record<string, SiteImage> = {
	"ban-le-erp": imageRetailPos,
	"thuong-mai-dien-tu": imageEcommercePacking,
	"tin-tuc-noi-dung": imageNewsroom,
	"bat-dong-san": imageRealEstate,
	"dang-tin-rao-vat": imageClassifieds,
	"my-pham-lam-dep": imageCosmetics,
	"fnb-dich-vu": imageCafeFnb,
	"nen-tang-tuy-bien": imageDesignFigma,
};

/** Second visual for the category detail page; never equals the primary. */
export const categorySecondaryImage: Record<string, SiteImage> = {
	"ban-le-erp": imageWarehouse,
	"thuong-mai-dien-tu": imageDelivery,
	"tin-tuc-noi-dung": imageErpDashboard,
	"bat-dong-san": imageHandover,
	"dang-tin-rao-vat": imageQrPayment,
	"my-pham-lam-dep": imageFashionBoutique,
	"fnb-dich-vu": imageRetailPos,
	"nen-tang-tuy-bien": imageBackendServer,
};

/* ---------------- Example blueprints (content.ts EXAMPLES) ----------------
 * Each example differs from its own category primary image so a category
 * page and its example card never show the same photo side by side. */

export const exampleImage: Record<string, SiteImage> = {
	"he-thong-ban-le-erp-da-chi-nhanh": imageMiniSupermarket,
	"cua-hang-thuong-mai-dien-tu": imageFashionBoutique,
	"website-tin-tuc-toa-soan": imageBackendServer,
	"website-du-an-bat-dong-san": imageDesignFigma,
	"cho-dang-tin-rao-vat": imageDelivery,
	"thuong-hieu-my-pham-lam-dep": imageRetailPos,
	"nha-hang-fnb-dat-ban-goi-mon": imageQrPayment,
	"nen-tang-website-tuy-bien-theo-figma": imageHandover,
};

/* ---------------- Articles (content.ts ARTICLES) ---------------- */

export const articleImage: Record<string, SiteImage> = {
	"backend-chac-website-nhanh-nghia-la-gi": imageBackendServer,
	"vi-sao-mer-khong-dung-wordpress": imagePosterBackend,
	"core-pack-nganh-dung-website-khong-xay-lai-admin": imageErpDashboard,
	"tu-figma-den-ngay-ra-mat": imageDesignFigma,
	"them-go-module-khong-fork-loi": imageWarehouse,
	"song-ngu-viet-anh-va-tim-kiem-khong-dau": imageNewsroom,
	"thanh-toan-vi-dien-tu-qr-ngan-hang-doi-soat": imageQrPayment,
	"bao-tri-dai-han-va-cap-nhat-mer-platform": imageHandover,
};

/** In-body visual for the article detail page; never equals the cover. */
export const articleInlineImage: Record<string, SiteImage> = {
	"backend-chac-website-nhanh-nghia-la-gi": imageErpDashboard,
	"vi-sao-mer-khong-dung-wordpress": imageDesignFigma,
	"core-pack-nganh-dung-website-khong-xay-lai-admin": imageMiniSupermarket,
	"tu-figma-den-ngay-ra-mat": imagePosterLaunch,
	"them-go-module-khong-fork-loi": imageBackendServer,
	"song-ngu-viet-anh-va-tim-kiem-khong-dau": imageClassifieds,
	"thanh-toan-vi-dien-tu-qr-ngan-hang-doi-soat": imageRetailPos,
	"bao-tri-dai-han-va-cap-nhat-mer-platform": imageBackendServer,
};

/* ---------------- Home gallery ---------------- */

export interface GalleryImage extends SiteImage {
	/** Landing dictionary key for the visible caption. */
	captionKey: LandingKey;
}

export const galleryImages: readonly GalleryImage[] = [
	{ ...imageRetailPos, captionKey: "mer.landing.imgCapRetailPos" },
	{ ...imageWarehouse, captionKey: "mer.landing.imgCapWarehouse" },
	{ ...imageCosmetics, captionKey: "mer.landing.imgCapCosmetics" },
	{ ...imageCafeFnb, captionKey: "mer.landing.imgCapCafeFnb" },
	{ ...imageNewsroom, captionKey: "mer.landing.imgCapNewsroom" },
	{ ...imageRealEstate, captionKey: "mer.landing.imgCapRealEstate" },
	{ ...imageDesignFigma, captionKey: "mer.landing.imgCapDesignFigma" },
	{ ...imageHandover, captionKey: "mer.landing.imgCapHandover" },
];

/* ---------------- Lookup with safe fallback ---------------- */

/**
 * Resolve a slug in one of the maps above. Unknown slugs (new content
 * added before its image assignment) fall back to the hero poster
 * instead of rendering a broken image.
 */
export function lookupImage(
	map: Record<string, SiteImage>,
	slug: string,
	fallback: SiteImage = heroImage,
): SiteImage {
	return map[slug] ?? fallback;
}

/* ---------------- Product (module) rotation ---------------- */

/**
 * Reduce a module group label to a language-stable token. products.ts
 * carries groupVi ("Nhom C - ...") and groupEn ("Group C - ..."); using
 * the raw label would change a module's image when the visitor switches
 * language, so only the group letter (A-H) feeds the hash. A bare letter
 * or any other string is normalized the same way.
 */
function groupToken(group: string): string {
	const normalized = group
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/\u0111/g, "d")
		.replace(/\u0110/g, "D")
		.toLowerCase();
	const match = /(?:group|nhom)\s*([a-z])/.exec(normalized);
	return match?.[1] ?? normalized.trim();
}

/**
 * Deterministic image for a product/module card: FNV-1a over
 * "slug#group" with a Wang-hash avalanche finalizer, rotated over all
 * 18 visuals. The avalanche step decorrelates alphabetically adjacent
 * slugs (platform-*, payment-*, ...) so neighbours in the default
 * product list do not repeat: measured on the current 59 modules,
 * 0 of 58 adjacent pairs share an image and all 18 images are used
 * (1-7 modules per image). Pass product.groupVi or product.groupEn;
 * both hash identically.
 */
export function productImage(slug: string, group: string = ""): SiteImage {
	const key = `${slug}#${groupToken(group)}`;
	let hash = 0x811c9dc5;
	for (let i = 0; i < key.length; i += 1) {
		hash ^= key.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	hash = (hash ^ 61) ^ (hash >>> 16);
	hash = (hash + (hash << 3)) >>> 0;
	hash ^= hash >>> 4;
	hash = Math.imul(hash, 0x27d4eb2d) >>> 0;
	hash = (hash ^ (hash >>> 15)) >>> 0;
	return ALL_SITE_IMAGES[hash % ALL_SITE_IMAGES.length]!;
}
