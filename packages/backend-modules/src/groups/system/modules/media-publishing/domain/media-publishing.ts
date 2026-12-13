/**
 * Media publishing domain (NEWS-01/02/07): the newsroom layer over
 * the shared headless CMS.
 *
 * The CMS stores articles; this module owns how a news site is run:
 * the category tree, breaking-news flags with priority and expiry,
 * homepage slot curation (hero / top stories / latest / per-category
 * rails), and the editorial assignment workflow from assignment to
 * scheduled publication. Everything is tenant-scoped: one newsroom
 * never sees another site's categories, slots or assignments.
 *
 * NEWS-07 ships NEWS_BLUEPRINT ("news-pro"), a complete news-site
 * blueprint in the website-packs format: CORE website modules plus
 * media-publishing and platform-seo, editorial content types
 * (article / category / static page / author), theme, sample
 * entries, newsroom roles and menu. It extends the basic "news"
 * blueprint of website-packs with the newsroom layer.
 */
import {
	CORE_WEBSITE_MODULES,
	type WebsiteBlueprint,
} from "../../website-packs/domain/website-packs";

/** NEWS-01: news category, optionally nested under a parent category. */
export interface NewsCategory {
	id: string;
	tenantId: string;
	/** Slug code, unique within the tenant. */
	code: string;
	name: string;
	/** Code of the parent category, when nested. */
	parentCode?: string;
	/** Display order within its level (ascending). */
	order: number;
	active: boolean;
	createdAt: number;
	updatedAt: number;
}

/**
 * NEWS-01: breaking-news flag on an article. articleRef is the CMS
 * entry slug (or id) the frontend resolves; the flag stops being
 * breaking once expiresAt passes.
 */
export interface BreakingNews {
	id: string;
	tenantId: string;
	articleRef: string;
	/** 1 (low) .. 5 (most urgent); higher sorts first. */
	priority: number;
	/** Epoch ms after which the article is no longer breaking. */
	expiresAt: number;
	createdAt: number;
	updatedAt: number;
}

export const BREAKING_PRIORITY_MIN = 1;
export const BREAKING_PRIORITY_MAX = 5;

/**
 * NEWS-01: one curated homepage slot. Slot names are "hero",
 * "top-stories", "latest" or "category:<category-code>" for a
 * per-category rail. items are articleRefs in display order.
 */
export interface HomepageSlot {
	tenantId: string;
	slot: string;
	items: string[];
	updatedAt: number;
}

export const HOMEPAGE_SLOT_PATTERN =
	/^(hero|top-stories|latest|category:[a-z0-9]+(?:-[a-z0-9]+)*)$/;

/** Slots every homepage layout always reports, even when empty. */
export const DEFAULT_HOMEPAGE_SLOTS: readonly string[] = [
	"hero",
	"top-stories",
	"latest",
];

/** Homepage layout: curated slots plus still-active breaking news. */
export interface HomepageLayout {
	slots: HomepageSlot[];
	breaking: BreakingNews[];
}

/** NEWS-02: editorial assignment lifecycle. */
export type AssignmentStatus =
	| "assigned"
	| "writing"
	| "editing"
	| "approved"
	| "scheduled"
	| "published"
	| "rejected";

export const ASSIGNMENT_STATUSES: readonly AssignmentStatus[] = [
	"assigned",
	"writing",
	"editing",
	"approved",
	"scheduled",
	"published",
	"rejected",
];

/**
 * Allowed editorial transitions; anything else is INVALID_TRANSITION.
 * approved -> scheduled requires a future scheduledAt; rejected
 * requires a reason and can be re-assigned; scheduled can fall back
 * to approved to unschedule. publishDue moves due scheduled items to
 * published.
 */
export const ASSIGNMENT_TRANSITIONS: Readonly<
	Record<AssignmentStatus, readonly AssignmentStatus[]>
> = {
	assigned: ["writing", "rejected"],
	writing: ["editing", "rejected"],
	editing: ["approved", "writing", "rejected"],
	approved: ["scheduled", "published", "editing", "rejected"],
	scheduled: ["published", "approved"],
	published: [],
	rejected: ["assigned"],
};

export interface AssignmentHistoryEntry {
	from?: AssignmentStatus;
	to: AssignmentStatus;
	at: number;
	actorId?: string;
	note?: string;
}

/** NEWS-02: one article's newsroom assignment and workflow state. */
export interface EditorialAssignment {
	id: string;
	tenantId: string;
	/** CMS entry slug (or id) being produced. */
	articleRef: string;
	authorId: string;
	editorId?: string;
	status: AssignmentStatus;
	/** Epoch ms deadline for the author/editor, when set. */
	dueAt?: number;
	/** Epoch ms the article is scheduled to go live, when scheduled. */
	scheduledAt?: number;
	publishedAt?: number;
	/** Reason recorded on the latest rejection, when rejected. */
	rejectionReason?: string;
	history: AssignmentHistoryEntry[];
	createdAt: number;
	updatedAt: number;
}

/**
 * NEWS-07: complete news-site blueprint ("news-pro") in the
 * website-packs format. Registered into WebsitePacksService by
 * MediaPublishingService.registerBlueprint() so a newsroom site can
 * be provisioned in one touch like the built-in packs.
 */
export const NEWS_BLUEPRINT: WebsiteBlueprint = {
	code: "news-pro",
	name: "Website tin tức tòa soạn (News Pro)",
	version: "1.0.0",
	description:
		"Trang tin tức/báo điện tử hoàn chỉnh trên MER Platform: CORE website + media-publishing (chuyên mục, tin nóng, sắp xếp trang chủ, quy trình tòa soạn, hẹn giờ đăng) + platform-seo. Bài viết/chuyên mục/trang tĩnh/tác giả trên CMS dùng chung; frontend dựng theo Figma của khách, admin dùng chung.",
	modules: [...CORE_WEBSITE_MODULES, "media-publishing", "platform-seo"],
	contentTypes: [
		{
			code: "bai-viet",
			name: "Bài viết",
			fields: [
				{ key: "tieu-de-phu", label: "Tiêu đề phụ", type: "text", required: false },
				{ key: "mo-ta", label: "Mô tả ngắn (sapo)", type: "text", required: true },
				{ key: "noi-dung", label: "Nội dung", type: "richtext", required: true },
				{ key: "anh-bia", label: "Ảnh bìa", type: "media", required: false },
				{ key: "chu-thich-anh", label: "Chú thích ảnh bìa", type: "text", required: false },
				{ key: "tac-gia", label: "Tác giả (slug)", type: "text", required: true },
				{
					key: "chuyen-muc",
					label: "Chuyên mục",
					type: "select",
					required: true,
					options: [
						"thoi-su",
						"kinh-te",
						"xa-hoi",
						"van-hoa",
						"the-thao",
						"cong-nghe",
					],
				},
				{ key: "tu-khoa", label: "Từ khóa", type: "text", required: false },
				{ key: "tin-nong", label: "Tin nóng", type: "boolean", required: false },
				{ key: "noi-bat", label: "Bài nổi bật", type: "boolean", required: false },
			],
		},
		{
			code: "chuyen-muc",
			name: "Chuyên mục",
			fields: [
				{ key: "mo-ta", label: "Mô tả", type: "text", required: false },
				{ key: "chuyen-muc-cha", label: "Chuyên mục cha (slug)", type: "text", required: false },
				{ key: "thu-tu", label: "Thứ tự hiển thị", type: "number", required: false },
				{ key: "hien-thi", label: "Hiển thị trên menu", type: "boolean", required: false },
			],
		},
		{
			code: "trang-tinh",
			name: "Trang tĩnh",
			fields: [
				{ key: "mo-ta", label: "Mô tả ngắn", type: "text", required: false },
				{ key: "noi-dung", label: "Nội dung", type: "richtext", required: true },
			],
		},
		{
			code: "tac-gia",
			name: "Tác giả",
			fields: [
				{ key: "chuc-danh", label: "Chức danh", type: "text", required: false },
				{ key: "gioi-thieu", label: "Giới thiệu", type: "richtext", required: false },
				{ key: "anh-dai-dien", label: "Ảnh đại diện", type: "media", required: false },
				{ key: "email", label: "Email tòa soạn", type: "text", required: false },
			],
		},
	],
	theme: {
		colors: {
			primary: "#b91c1c",
			accent: "#1d4ed8",
			background: "#ffffff",
			text: "#111827",
		},
		fontFamily: "Noto Serif, Georgia, serif",
		fontSizeBase: 17,
		radius: 4,
		spacingUnit: 8,
	},
	sampleEntries: [
		{
			typeCode: "chuyen-muc",
			slug: "thoi-su",
			title: "Thời sự",
			fields: {
				"mo-ta": "Tin thời sự trong nước và quốc tế cập nhật liên tục.",
				"thu-tu": 1,
				"hien-thi": true,
			},
		},
		{
			typeCode: "chuyen-muc",
			slug: "kinh-te",
			title: "Kinh tế",
			fields: {
				"mo-ta": "Thị trường, doanh nghiệp và chính sách kinh tế.",
				"thu-tu": 2,
				"hien-thi": true,
			},
		},
		{
			typeCode: "tac-gia",
			slug: "ban-bien-tap",
			title: "Ban biên tập",
			fields: {
				"chuc-danh": "Ban biên tập",
				"gioi-thieu": "<p>Đội ngũ biên tập chịu trách nhiệm nội dung trang tin.</p>",
				email: "toasoan@example.vn",
			},
		},
		{
			typeCode: "bai-viet",
			slug: "chao-mung-den-voi-toa-soan",
			title: "Chào mừng đến với tòa soạn của chúng tôi",
			fields: {
				"tieu-de-phu": "Bài viết mẫu đầu tiên trên blueprint news-pro",
				"mo-ta": "Bài mẫu được tạo tự động khi dựng site tin tức từ blueprint news-pro của MER Platform.",
				"noi-dung":
					"<p>Chào mừng bạn đến với trang tin. Tòa soạn quản lý chuyên mục, tin nóng, vị trí trang chủ và quy trình giao bài trong admin dùng chung; nội dung mẫu này có thể sửa hoặc xóa.</p>",
				"anh-bia": "https://mercms.shop/images/mer-wide-img-newsroom.svg",
				"tac-gia": "ban-bien-tap",
				"chuyen-muc": "thoi-su",
				"tin-nong": false,
				"noi-bat": true,
			},
		},
		{
			typeCode: "bai-viet",
			slug: "kinh-te-so-tang-truong",
			title: "Kinh tế số tiếp tục tăng trưởng hai con số",
			fields: {
				"mo-ta": "Bài mẫu thuộc chuyên mục Kinh tế để kiểm tra rail chuyên mục trên trang chủ.",
				"noi-dung":
					"<p>Bài viết mẫu thứ hai, dùng để nghiệm thu danh sách theo chuyên mục, tin liên quan và hẹn giờ đăng của tòa soạn.</p>",
				"tac-gia": "ban-bien-tap",
				"chuyen-muc": "kinh-te",
				"noi-bat": false,
			},
		},
		{
			typeCode: "trang-tinh",
			slug: "gioi-thieu",
			title: "Giới thiệu",
			fields: {
				"mo-ta": "Giới thiệu về tòa soạn và tôn chỉ hoạt động.",
				"noi-dung":
					"<p>Chúng tôi là đội ngũ báo chí độc lập, đưa tin nhanh và chính xác. Trang này là nội dung mẫu từ blueprint news-pro.</p>",
			},
		},
		{
			typeCode: "trang-tinh",
			slug: "lien-he-toa-soan",
			title: "Liên hệ tòa soạn",
			fields: {
				"mo-ta": "Kênh tiếp nhận thông tin bạn đọc.",
				"noi-dung":
					"<p>Gửi thông tin, phản hồi và yêu cầu đính chính về địa chỉ email của tòa soạn. Nội dung mẫu từ blueprint news-pro.</p>",
			},
		},
	],
	roles: [
		{
			code: "tong-bien-tap",
			name: "Tổng biên tập",
			permissions: [
				"media-publishing.read",
				"media-publishing.manage",
				"content-cms.read",
				"content-cms.manage",
				"site-builder.read",
				"headless-api.read",
				"website-packs.read",
			],
		},
		{
			code: "bien-tap-vien",
			name: "Biên tập viên",
			permissions: [
				"media-publishing.read",
				"media-publishing.manage",
				"content-cms.read",
				"content-cms.manage",
			],
		},
		{
			code: "phong-vien",
			name: "Phóng viên",
			permissions: [
				"media-publishing.read",
				"content-cms.read",
				"content-cms.manage",
			],
		},
		{
			code: "thu-ky-toa-soan",
			name: "Thư ký tòa soạn",
			permissions: [
				"media-publishing.read",
				"media-publishing.manage",
				"content-cms.read",
			],
		},
	],
	menu: [
		{ label: "Trang chủ", path: "/" },
		{ label: "Thời sự", path: "/chuyen-muc/thoi-su" },
		{ label: "Kinh tế", path: "/chuyen-muc/kinh-te" },
		{ label: "Xã hội", path: "/chuyen-muc/xa-hoi" },
		{ label: "Văn hóa", path: "/chuyen-muc/van-hoa" },
		{ label: "Thể thao", path: "/chuyen-muc/the-thao" },
		{ label: "Công nghệ", path: "/chuyen-muc/cong-nghe" },
		{ label: "Tác giả", path: "/tac-gia" },
		{ label: "Giới thiệu", path: "/trang/gioi-thieu" },
		{ label: "Liên hệ tòa soạn", path: "/trang/lien-he-toa-soan" },
	],
};

/** Alias matching the blueprint code, for callers that prefer it. */
export const NEWS_PRO_BLUEPRINT: WebsiteBlueprint = NEWS_BLUEPRINT;
