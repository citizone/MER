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

/* ---------------- Poster (text) vs photo fit ----------------
 * Some artwork carries baked-in headline text or UI text at its
 * edges: fanpage/day-13 article posters, the launch/backend
 * posters, admin-screen and project/Figma screenshots. Cropping
 * those with object-fit: cover into a frame of another ratio cuts
 * headline lines off (the square day-13 posters in the wide
 * featured frame, portrait posters in 16/9 cards, thumbnails).
 * Those files must always render whole and centred
 * (object-fit: contain over an espresso/gold gradient that fills
 * the frame); plain editorial photos keep cover.
 *
 * Classification is by file-name family, the single registry
 * below. Render sites tag the <Image>/<img> with
 * data-fit={imageFit(src)}; app/globals.css keys the contain
 * treatment off that attribute (plus the same prefixes in src as
 * a safety net for any site that forgets the tag). New poster
 * artwork: keep one of these prefixes, or add its prefix here
 * AND to the selector list in globals.css. */
export type ImageFit = "poster" | "photo";

export const POSTER_IMAGE_PREFIXES = [
	"mer-day13-",
	"mer-fanpage-",
	"mer-poster-",
	"mer-admin-",
	"mer-shot-",
	"mer-figma-",
	"mer-ba-",
] as const;

export function isPosterImage(src: string): boolean {
	const file = src.split("/").pop() ?? src;
	return POSTER_IMAGE_PREFIXES.some((prefix) => file.startsWith(prefix));
}

export function imageFit(src: string): ImageFit {
	return isPosterImage(src) ? "poster" : "photo";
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
export const IMG_PHARMACY = "/images/mer-img-pharmacy.svg";
export const IMG_ELECTRONICS = "/images/mer-img-electronics.svg";
export const IMG_BUILDING_MATERIALS = "/images/mer-img-building-materials.svg";
export const IMG_FURNITURE = "/images/mer-img-furniture.svg";
export const IMG_SALON_SPA = "/images/mer-img-salon-spa.svg";
export const IMG_GARAGE = "/images/mer-img-garage.svg";
export const IMG_MOTHER_BABY = "/images/mer-img-mother-baby.svg";
export const IMG_BOOKSTORE = "/images/mer-img-bookstore.svg";
export const IMG_PET_SHOP = "/images/mer-img-pet-shop.svg";
export const IMG_FLOWER_GIFT = "/images/mer-img-flower-gift.svg";
const IMG_CHEESE = "/images/mer-img-cheese.svg";
const IMG_SOFA = "/images/mer-img-sofa.svg";
const IMG_CRAFT_BEER = "/images/mer-img-craft-beer.svg";
const IMG_COFFEE = "/images/mer-img-coffee.svg";
const IMG_HEALTHCARE = "/images/mer-img-healthcare.svg";
const IMG_MARINE = "/images/mer-img-marine.svg";
const IMG_NAIL = "/images/mer-img-nail.svg";
const IMG_WIFI = "/images/mer-img-wifi.svg";
const IMG_TEAM_LEADER = "/images/mer-img-team-leader.svg";
const IMG_QA_TESTING = "/images/mer-img-qa-testing.svg";
const IMG_MAINTENANCE = "/images/mer-img-maintenance.svg";
const IMG_FIGMA_CODE = "/images/mer-img-figma-code.svg";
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
export const imagePharmacy: SiteImage = {
	src: IMG_PHARMACY,
	altKey: "mer.landing.imgAltPharmacy",
};
export const imageElectronics: SiteImage = {
	src: IMG_ELECTRONICS,
	altKey: "mer.landing.imgAltElectronics",
};
export const imageBuildingMaterials: SiteImage = {
	src: IMG_BUILDING_MATERIALS,
	altKey: "mer.landing.imgAltBuildingMaterials",
};
export const imageFurniture: SiteImage = {
	src: IMG_FURNITURE,
	altKey: "mer.landing.imgAltFurniture",
};
export const imageSalonSpa: SiteImage = {
	src: IMG_SALON_SPA,
	altKey: "mer.landing.imgAltSalonSpa",
};
export const imageGarage: SiteImage = {
	src: IMG_GARAGE,
	altKey: "mer.landing.imgAltGarage",
};
export const imageMotherBaby: SiteImage = {
	src: IMG_MOTHER_BABY,
	altKey: "mer.landing.imgAltMotherBaby",
};
export const imageBookstore: SiteImage = {
	src: IMG_BOOKSTORE,
	altKey: "mer.landing.imgAltBookstore",
};
export const imagePetShop: SiteImage = {
	src: IMG_PET_SHOP,
	altKey: "mer.landing.imgAltPetShop",
};
export const imageFlowerGift: SiteImage = {
	src: IMG_FLOWER_GIFT,
	altKey: "mer.landing.imgAltFlowerGift",
};
export const imageCheese: SiteImage = {
	src: IMG_CHEESE,
	altKey: "mer.landing.imgAltCheese",
};
export const imageSofa: SiteImage = {
	src: IMG_SOFA,
	altKey: "mer.landing.imgAltSofa",
};
export const imageCraftBeer: SiteImage = {
	src: IMG_CRAFT_BEER,
	altKey: "mer.landing.imgAltCraftBeer",
};
export const imageCoffee: SiteImage = {
	src: IMG_COFFEE,
	altKey: "mer.landing.imgAltCoffee",
};
export const imageHealthcare: SiteImage = {
	src: IMG_HEALTHCARE,
	altKey: "mer.landing.imgAltHealthcare",
};
export const imageMarine: SiteImage = {
	src: IMG_MARINE,
	altKey: "mer.landing.imgAltMarine",
};
export const imageNail: SiteImage = {
	src: IMG_NAIL,
	altKey: "mer.landing.imgAltNail",
};
export const imageWifi: SiteImage = {
	src: IMG_WIFI,
	altKey: "mer.landing.imgAltWifi",
};
export const imageTeamLeader: SiteImage = {
	src: IMG_TEAM_LEADER,
	altKey: "mer.landing.imgAltTeamLeader",
};
export const imageQaTesting: SiteImage = {
	src: IMG_QA_TESTING,
	altKey: "mer.landing.imgAltQaTesting",
};
export const imageMaintenance: SiteImage = {
	src: IMG_MAINTENANCE,
	altKey: "mer.landing.imgAltMaintenance",
};
export const imageFigmaCode: SiteImage = {
	src: IMG_FIGMA_CODE,
	altKey: "mer.landing.imgAltFigmaCode",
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
	imagePharmacy,
	imageElectronics,
	imageBuildingMaterials,
	imageFurniture,
	imageSalonSpa,
	imageGarage,
	imageMotherBaby,
	imageBookstore,
	imagePetShop,
	imageFlowerGift,
	imageCheese,
	imageSofa,
	imageCraftBeer,
	imageCoffee,
	imageHealthcare,
	imageMarine,
	imageNail,
	imageWifi,
	imageTeamLeader,
	imageQaTesting,
	imageMaintenance,
	imageFigmaCode,
];

/* ---------------- Page-level visuals ---------------- */

/** Home hero: the MER dev team at work (HQ editorial image). */
export const heroImage: SiteImage = {
	src: "/images/mer-hq-hero-team.svg",
	altKey: "mer.landing.imgAltHeroTeam",
};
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
	"thoi-trang": imageFashionBoutique,
	"tap-hoa-sieu-thi-mini": imageMiniSupermarket,
	"nha-thuoc": imagePharmacy,
	"dien-thoai-dien-may": imageElectronics,
	"vat-lieu-xay-dung": imageBuildingMaterials,
	"noi-that-gia-dung": imageFurniture,
	"salon-spa": imageSalonSpa,
	"gara-o-to-xe-may": imageGarage,
	"me-va-be": imageMotherBaby,
	"sach-van-phong-pham": imageBookstore,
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
	"thoi-trang": imageCosmetics,
	"tap-hoa-sieu-thi-mini": imageRetailPos,
	"nha-thuoc": imageWarehouse,
	"dien-thoai-dien-may": imageQrPayment,
	"vat-lieu-xay-dung": imageDelivery,
	"noi-that-gia-dung": imageHandover,
	"salon-spa": imageCosmetics,
	"gara-o-to-xe-may": imageWarehouse,
	"me-va-be": imageFlowerGift,
	"sach-van-phong-pham": imageNewsroom,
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
	"chuoi-cua-hang-thoi-trang": imageRetailPos,
	"sieu-thi-mini-tap-hoa": imageWarehouse,
	"chuoi-nha-thuoc-lo-han-dung": imageQrPayment,
	"cua-hang-dien-thoai-dien-may": imageErpDashboard,
	"dai-ly-vat-lieu-xay-dung": imageWarehouse,
	"showroom-noi-that-gia-dung": imageRealEstate,
	"salon-spa-dat-lich-lien-trinh": imageFashionBoutique,
	"gara-o-to-xe-may-bao-duong": imageDelivery,
	"cua-hang-me-va-be-theo-do-tuoi": imagePetShop,
	"nha-sach-van-phong-pham": imageDesignFigma,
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
	"quan-ly-nha-thuoc-lo-han-dung": imagePharmacy,
	"ban-vat-lieu-xay-dung-cong-no-nha-thau": imageBuildingMaterials,
	"gara-hen-lich-bao-duong-phu-tung": imageGarage,
	"me-va-be-giu-khach-theo-do-tuoi": imageMotherBaby,
	"salon-dat-lich-goi-lieu-trinh": imageSalonSpa,
	"dien-may-bao-hanh-seri-tra-gop": imageElectronics,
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
	"quan-ly-nha-thuoc-lo-han-dung": imageWarehouse,
	"ban-vat-lieu-xay-dung-cong-no-nha-thau": imageDelivery,
	"gara-hen-lich-bao-duong-phu-tung": imageWarehouse,
	"me-va-be-giu-khach-theo-do-tuoi": imageFlowerGift,
	"salon-dat-lich-goi-lieu-trinh": imageCosmetics,
	"dien-may-bao-hanh-seri-tra-gop": imageQrPayment,
};

/* ---------------- Home gallery ---------------- */

export interface GalleryImage extends SiteImage {
	/** Landing dictionary key for the visible caption. */
	captionKey: LandingKey;
	/** Destination when the tile is clicked — every tile is a link. */
	href: string;
	/** Landing dictionary key for the hover CTA label. */
	ctaKey: LandingKey;
}

/* 13 tiles; the home mosaic makes 3 of them tall, so the grid fills
   exactly 16 cells (4 cols desktop, 2 cols tablet/mobile) with no
   empty cell in the last row. */
export const galleryImages: readonly GalleryImage[] = [
	{ ...imageRetailPos, captionKey: "mer.landing.imgCapRetailPos", href: "/giai-phap/ban-le-erp", ctaKey: "mer.landing.imgCtaIndustry" },
	{ ...imageWarehouse, captionKey: "mer.landing.imgCapWarehouse", href: "/giai-phap/tap-hoa-sieu-thi-mini", ctaKey: "mer.landing.imgCtaIndustry" },
	{ ...imageCosmetics, captionKey: "mer.landing.imgCapCosmetics", href: "/giai-phap/my-pham-lam-dep", ctaKey: "mer.landing.imgCtaIndustry" },
	{ ...imageCafeFnb, captionKey: "mer.landing.imgCapCafeFnb", href: "/giai-phap/fnb-dich-vu", ctaKey: "mer.landing.imgCtaIndustry" },
	{ ...imageNewsroom, captionKey: "mer.landing.imgCapNewsroom", href: "/giai-phap/tin-tuc-noi-dung", ctaKey: "mer.landing.imgCtaIndustry" },
	{ ...imageRealEstate, captionKey: "mer.landing.imgCapRealEstate", href: "/giai-phap/bat-dong-san", ctaKey: "mer.landing.imgCtaIndustry" },
	{ ...imageDesignFigma, captionKey: "mer.landing.imgCapDesignFigma", href: "/du-an?loai=figma", ctaKey: "mer.landing.imgCtaProject" },
	{ ...imageHandover, captionKey: "mer.landing.imgCapHandover", href: "/chinh-sach/bao-hanh-ho-tro", ctaKey: "mer.landing.imgCtaPolicy" },
	{ ...imageEcommercePacking, captionKey: "mer.landing.imgCapEcommerce", href: "/giai-phap/thuong-mai-dien-tu", ctaKey: "mer.landing.imgCtaIndustry" },
	{ ...imageFashionBoutique, captionKey: "mer.landing.imgCapFashion", href: "/giai-phap/thoi-trang", ctaKey: "mer.landing.imgCtaIndustry" },
	{ ...imageMiniSupermarket, captionKey: "mer.landing.imgCapMiniMarket", href: "/giai-phap/tap-hoa-sieu-thi-mini", ctaKey: "mer.landing.imgCtaIndustry" },
	{ ...imageQrPayment, captionKey: "mer.landing.imgCapQrPayment", href: "/san-pham?nhom=c", ctaKey: "mer.landing.imgCtaModule" },
	{ ...imageErpDashboard, captionKey: "mer.landing.imgCapErpDashboard", href: "/san-pham", ctaKey: "mer.landing.imgCtaModule" },
];


/* ---------------- Guides & policies ---------------- */

export const guideImage: Record<string, SiteImage> = {
	"bat-dau": imageDesignFigma,
	"ban-hang-pos": imageRetailPos,
	"kho-san-pham": imageWarehouse,
	"khach-hang-crm": imageCosmetics,
	"thanh-toan": imageQrPayment,
	"bao-cao": imageErpDashboard,
	"website-noi-dung": imageNewsroom,
	"tai-khoan-phan-quyen": imageBackendServer,
};

export const policyImage: Record<string, SiteImage> = {
	"bao-mat-thong-tin": imageBackendServer,
	"dieu-khoan-su-dung": imageErpDashboard,
	"bao-hanh-ho-tro": imageHandover,
	"thanh-toan-hoan-tien": imageQrPayment,
	"an-toan-sao-luu-du-lieu": imageWarehouse,
	"trien-khai-ban-giao": imageDesignFigma,
};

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
 * product list do not repeat: measured on the current 60 modules,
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

const SHOT_BATDONGSAN68 = "/images/mer-shot-batdongsan68.svg";
export const imageShotBatdongsan68: SiteImage = {
	src: SHOT_BATDONGSAN68,
	altKey: "mer.landing.imgAltProjectShot",
};

const SHOT_OTTIMA_CHEESE = "/images/mer-shot-ottima-cheese.svg";
export const imageShotOttimaCheese: SiteImage = {
	src: SHOT_OTTIMA_CHEESE,
	altKey: "mer.landing.imgAltProjectShot",
};

const SHOT_SOFA_COMPANY = "/images/mer-shot-sofa-company.svg";
export const imageShotSofaCompany: SiteImage = {
	src: SHOT_SOFA_COMPANY,
	altKey: "mer.landing.imgAltProjectShot",
};

const SHOT_BLINGERIE = "/images/mer-shot-blingerie.svg";
export const imageShotBlingerie: SiteImage = {
	src: SHOT_BLINGERIE,
	altKey: "mer.landing.imgAltProjectShot",
};

const SHOT_NESPRESSO_VIETNAM = "/images/mer-shot-nespresso-vietnam.svg";
export const imageShotNespressoVietnam: SiteImage = {
	src: SHOT_NESPRESSO_VIETNAM,
	altKey: "mer.landing.imgAltProjectShot",
};

const SHOT_VICTORIA_HEALTHCARE = "/images/mer-shot-victoria-healthcare.svg";
export const imageShotVictoriaHealthcare: SiteImage = {
	src: SHOT_VICTORIA_HEALTHCARE,
	altKey: "mer.landing.imgAltProjectShot",
};

const SHOT_ODMS_BADUDSTYR = "/images/mer-shot-odms-badudstyr.svg";
export const imageShotOdmsBadudstyr: SiteImage = {
	src: SHOT_ODMS_BADUDSTYR,
	altKey: "mer.landing.imgAltProjectShot",
};

const SHOT_EFI_ESBJERG = "/images/mer-shot-efi-esbjerg.svg";
export const imageShotEfiEsbjerg: SiteImage = {
	src: SHOT_EFI_ESBJERG,
	altKey: "mer.landing.imgAltProjectShot",
};

const SHOT_DREAM_SHOP = "/images/mer-shot-dream-shop.svg";
export const imageShotDreamShop: SiteImage = {
	src: SHOT_DREAM_SHOP,
	altKey: "mer.landing.imgAltProjectShot",
};

const SHOT_HEART_OF_DARKNESS = "/images/mer-shot-heart-of-darkness.svg";
export const imageShotHeartOfDarkness: SiteImage = {
	src: SHOT_HEART_OF_DARKNESS,
	altKey: "mer.landing.imgAltProjectShot",
};

export const imageLeaderOg: SiteImage = {
	src: "/images/mer-leader-og-illustration.svg",
	altKey: "mer.landing.leaderName",
};

export const projectImage: Record<string, SiteImage> = {
	"ottima-cheese": imageShotOttimaCheese,
	"sofa-company": imageShotSofaCompany,
	blingerie: imageShotBlingerie,
	"heart-of-darkness": imageShotHeartOfDarkness,
	"nespresso-vietnam": imageShotNespressoVietnam,
	"victoria-healthcare": imageShotVictoriaHealthcare,
	"efi-esbjerg": imageShotEfiEsbjerg,
	"dream-shop": imageShotDreamShop,
	sencibio: imageCosmetics,
	batdongsan68: imageShotBatdongsan68,
	"trang-sakia": imageNail,
	wifiprovn: { src: "/images/mer-shot-wifiprovn.svg", altKey: "mer.landing.imgAltProjectShot" },
	"mer-erp-platform": imageErpDashboard,
	"noi-that-tam-dan": imageFurniture,
	"odms-badudstyr": imageShotOdmsBadudstyr,
	"bite-mobile-center": imageElectronics,
	"gk-concept": imageBuildingMaterials,
	weconstruction: imageHandover,
	picaverse: imageNewsroom,
	baive: imageCafeFnb,
	"baive-management": imageErpDashboard,
	"dispatch-kpop": imageClassifieds,
	ogori: imageWarehouse,
	bukkii: imageSalonSpa,
	bookas: imageBookstore,
	doholic: imageFashionBoutique,
	totliving: imageFurniture,
	"du-an": imageDesignFigma,
	portfolio: imageLeaderOg,
	"figma-thanh-hung": { src: "/images/mer-figma-thanh-hung.svg", altKey: "mer.landing.imgAltProjectShot" },
	"figma-website-hai-san": { src: "/images/mer-figma-hai-san.svg", altKey: "mer.landing.imgAltProjectShot" },
	"figma-dlv-app": { src: "/images/mer-figma-dlv.svg", altKey: "mer.landing.imgAltProjectShot" },
	"figma-noi-that-kien-truc": { src: "/images/mer-figma-noi-that-kien-truc.svg", altKey: "mer.landing.imgAltProjectShot" },
	"figma-venusgiti-resort": { src: "/images/mer-figma-venusgiti.svg", altKey: "mer.landing.imgAltProjectShot" },
	"figma-9inn-homestay": { src: "/images/mer-figma-9inn.svg", altKey: "mer.landing.imgAltProjectShot" },
	"figma-landing-du-lich-bien": { src: "/images/mer-figma-landing-bien.svg", altKey: "mer.landing.imgAltProjectShot" },
	"figma-dashboard-admin": { src: "/images/mer-figma-dashboard.svg", altKey: "mer.landing.imgAltProjectShot" },
};
