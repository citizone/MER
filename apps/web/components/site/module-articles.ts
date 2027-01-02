/**
 * One SEO article per MER module (73 modules → 73 articles), built
 * from the real module data in ./products (name, description, four
 * features, group, tier, API route count, fitting industries) plus
 * group-specific editorial templates. Every article is bilingual,
 * carries its own FAQ and internal links, and never invents numbers
 * beyond the module's real route count.
 */
import { CATEGORIES, EXAMPLES, type Localized } from "./content";
import { PROJECTS } from "./projects";
import { PRODUCTS, type SiteProduct } from "./products";

export interface ModuleArticleSection {
	heading: Localized;
	paragraphs: { vi: string[]; en: string[] };
	bullets?: { vi: string[]; en: string[] };
}

export interface ModuleArticle {
	slug: string;
	product: SiteProduct;
	title: Localized;
	description: Localized;
	sections: ModuleArticleSection[];
	faq: { question: Localized; answer: Localized }[];
	industrySlugs: string[];
	relatedSlugs: string[];
}

export const MODULE_ARTICLE_GROUP_CONTEXT: Record<
	string,
	{ problem: Localized; angle: Localized }
> = {
	"Nhóm A — Điều hành & chiến lược": {
		problem: {
			vi: "Ban điều hành thường phải chờ báo cáo cuối tháng mới biết doanh nghiệp đang đi đúng hướng hay không, trong khi quyết định cần số liệu ngay trong ngày. Dữ liệu nằm rải rác ở từng bộ phận, mỗi nơi một cách tính, nên cuộc họp nào cũng bắt đầu bằng việc tranh luận xem con số nào mới đúng.",
			en: "Leadership often waits for month-end reports to learn whether the business is on track, while decisions need numbers today. Data sits scattered across departments, each counting differently, so every meeting starts by arguing about which figure is right.",
		},
		angle: {
			vi: "Nhóm điều hành và chiến lược của MER gom các chỉ số quan trọng về một nơi, tính từ dữ liệu vận hành thật thay vì nhập tay lại, để người quản lý nhìn một màn hình là nắm được tình hình và truy ngược xuống được từng chứng từ khi cần kiểm chứng.",
			en: "MER's executive and strategy group brings the key indicators into one place, computed from real operational data instead of re-typed spreadsheets, so managers grasp the situation from one screen and can drill back to individual documents when they need to verify.",
		},
	},
	"Nhóm B — Nhân sự": {
		problem: {
			vi: "Quản lý nhân sự bằng file rời rạc khiến chấm công, lương và hồ sơ nhân viên dễ lệch nhau: một người nghỉ việc nhưng vẫn còn trong bảng lương, một ca làm bị tính thiếu, và cuối tháng kế toán phải đối chiếu thủ công từng dòng.",
			en: "Managing people with scattered files makes attendance, payroll and employee records drift apart: someone leaves but stays on payroll, a shift is under-counted, and accounting reconciles every line by hand at month-end.",
		},
		angle: {
			vi: "Nhóm nhân sự của MER nối hồ sơ, ca làm, chấm công và lương thành một luồng duy nhất, có phân quyền rõ ràng theo vai trò, để dữ liệu người lao động luôn nhất quán từ ngày vào làm tới ngày nghỉ việc.",
			en: "MER's HR group connects records, shifts, attendance and payroll into one flow with clear role-based permissions, so employee data stays consistent from the first working day to the last.",
		},
	},
	"Nhóm C — Tài chính & kế toán": {
		problem: {
			vi: "Tiền vào tiền ra mỗi ngày qua nhiều kênh — quầy, website, ví điện tử, chuyển khoản — nhưng sổ sách thường chỉ được cập nhật sau, khiến công nợ, dòng tiền và lãi lỗ luôn chậm hơn thực tế và khó truy vết khi có chênh lệch.",
			en: "Money moves every day through many channels — counter, website, e-wallets, bank transfers — yet the books are usually updated later, so receivables, cash flow and profit always lag reality and discrepancies are hard to trace.",
		},
		angle: {
			vi: "Nhóm tài chính và kế toán của MER ghi nhận sự kiện tiền tệ ngay khi nghiệp vụ phát sinh ở các module nguồn, chuẩn hoá thành chứng từ và bút toán có thể truy vết, để con số tài chính luôn khớp với vận hành thật.",
			en: "MER's finance and accounting group records monetary events the moment they happen in source modules and standardises them into traceable documents and journal entries, so financial figures always match real operations.",
		},
	},
	"Nhóm D — Bán hàng & khách hàng": {
		problem: {
			vi: "Bán hàng đa kênh mà mỗi kênh một hệ thống riêng sẽ sinh ra cảnh giá lệch, tồn kho sai, khách mua ở quầy nhưng nhân viên online không biết, và khuyến mãi áp dụng không nhất quán giữa các điểm bán.",
			en: "Selling across channels with a separate system per channel creates mismatched prices, wrong stock, customers known at the counter but invisible online, and promotions applied inconsistently between locations.",
		},
		angle: {
			vi: "Nhóm bán hàng và khách hàng của MER dùng chung một lõi dữ liệu sản phẩm, giá, tồn kho và khách hàng cho mọi kênh, để trải nghiệm mua sắm nhất quán và đội bán hàng nhìn thấy cùng một sự thật.",
			en: "MER's sales and customer group shares one core of product, price, stock and customer data across every channel, so the buying experience stays consistent and the sales team sees the same truth.",
		},
	},
	"Nhóm E — Sản phẩm, kho & chuỗi cung ứng": {
		problem: {
			vi: "Tồn kho sai là lỗi đắt nhất của bán lẻ: hệ thống báo còn hàng nhưng kệ trống, hàng sắp hết hạn không ai biết, và nhập hàng theo cảm tính khiến vốn bị chôn trong những mặt hàng bán chậm.",
			en: "Wrong inventory is retail's most expensive error: the system says in stock while the shelf is empty, near-expiry goods go unnoticed, and gut-feel purchasing traps capital in slow-moving items.",
		},
		angle: {
			vi: "Nhóm sản phẩm, kho và chuỗi cung ứng của MER theo dõi tồn kho theo từng chi nhánh, lô và trạng thái, nối thẳng với bán hàng và mua hàng, để quyết định nhập — chuyển — xả hàng đều dựa trên số liệu thật.",
			en: "MER's product, warehouse and supply-chain group tracks stock by branch, batch and status, wired directly into sales and purchasing, so buy, transfer and clearance decisions all rest on real numbers.",
		},
	},
	"Nhóm F — Vận hành & quản trị nội bộ": {
		problem: {
			vi: "Khi doanh nghiệp lớn dần, quy trình nội bộ dựa vào trí nhớ và tin nhắn rời rạc sẽ vỡ: việc bị quên, phê duyệt không ai theo dõi, tài liệu mỗi người giữ một bản và không biết bản nào mới nhất.",
			en: "As a business grows, internal processes held together by memory and scattered messages break down: tasks are forgotten, approvals go untracked, and everyone keeps their own copy of documents with no way to know which is current.",
		},
		angle: {
			vi: "Nhóm vận hành và quản trị nội bộ của MER biến quy trình thành luồng việc có trạng thái, người chịu trách nhiệm và lịch sử rõ ràng, để công việc chạy đều ngay cả khi đội ngũ thay đổi.",
			en: "MER's operations and internal-management group turns processes into workflows with clear status, owners and history, so work keeps flowing even as the team changes.",
		},
	},
	"Nhóm G — Nền tảng hệ thống & tăng trưởng": {
		problem: {
			vi: "Nhiều doanh nghiệp bị khoá chặt vào một nhà cung cấp: muốn thêm tính năng phải chờ, muốn đổi giao diện phải làm lại từ đầu, và dữ liệu khách hàng nằm trong hệ thống của người khác mà không xuất ra được.",
			en: "Many businesses get locked into one vendor: new features mean waiting, a new interface means starting over, and customer data sits in someone else's system with no way out.",
		},
		angle: {
			vi: "Nhóm nền tảng hệ thống và tăng trưởng của MER giữ cho hệ thống mở và thuộc về doanh nghiệp: API rõ ràng, module bật tắt theo nhu cầu, dữ liệu xuất được, và frontend riêng theo Figma mà không phải xây lại backend.",
			en: "MER's platform and growth group keeps the system open and owned by the business: clear APIs, modules switched on or off as needed, exportable data, and a bespoke Figma frontend without rebuilding the backend.",
		},
	},
	"Nhóm H — MER Platform & Website": {
		problem: {
			vi: "Mỗi dự án website mới thường bắt đầu lại từ số không: dựng lại admin, viết lại đăng nhập, phân quyền, quản lý nội dung — tốn nhiều tuần trước khi chạm được vào phần khách hàng thật sự nhìn thấy.",
			en: "Every new website project usually starts from zero: rebuilding admin, login, permissions and content management — weeks spent before touching anything customers actually see.",
		},
		angle: {
			vi: "Nhóm MER Platform và Website biến phần lặp lại đó thành nền tảng dùng chung: CORE bắt buộc, pack theo ngành, module chọn thêm và lớp tuỳ biến cao nhất, để mỗi dự án chỉ tập trung vào điểm khác biệt của khách hàng.",
			en: "The MER Platform and Website group turns that repetition into a shared platform: a mandatory CORE, industry packs, optional modules and a top customisation layer, so each project focuses only on what makes the client different.",
		},
	},
};

function tierLabel(tier: string): Localized {
	if (tier === "core")
		return { vi: "CORE — bắt buộc", en: "CORE — required" };
	if (tier === "industry")
		return { vi: "Theo ngành", en: "Industry pack" };
	return { vi: "Mở rộng", en: "Extended" };
}

export function buildModuleArticle(product: SiteProduct): ModuleArticle {
	const context =
		MODULE_ARTICLE_GROUP_CONTEXT[product.groupVi] ??
		MODULE_ARTICLE_GROUP_CONTEXT["Nhóm G — Nền tảng hệ thống & tăng trưởng"]!;
	const industries = CATEGORIES.filter((category) =>
		product.categories.includes(
			category.slug as SiteProduct["categories"][number],
		),
	);
	const industryNamesVi = industries
		.map((category) => category.name.vi)
		.join(", ");
	const industryNamesEn = industries
		.map((category) => category.name.en)
		.join(", ");
	const tier = tierLabel(product.tier);
	const related = PRODUCTS.filter(
		(item) =>
			item.slug !== product.slug &&
			item.categories.some((category) =>
				product.categories.includes(category),
			),
	)
		.slice(0, 4)
		.map((item) => item.slug);
	const example = EXAMPLES.find((item) =>
		item.modules.includes(product.slug),
	);
	const project = PROJECTS.find((item) =>
		product.categories.includes(
			(item.industrySlug ?? "") as SiteProduct["categories"][number],
		),
	);

	const sections: ModuleArticleSection[] = [
		{
			heading: {
				vi: `Vấn đề doanh nghiệp thường gặp trước khi có ${product.nameVi}`,
				en: `The problem businesses face before ${product.nameEn}`,
			},
			paragraphs: {
				vi: [
					context.problem.vi,
					`Đó chính là khoảng trống mà module ${product.nameVi} trong MER Platform được xây để lấp. ${product.descVi}`,
					`Thay vì thêm một công cụ rời rạc nữa vào danh sách phần mềm phải đăng nhập mỗi ngày, ${product.nameVi} nằm ngay trong cùng hệ thống với bán hàng, kho, khách hàng và báo cáo của MER. Dữ liệu chỉ nhập một lần ở nơi phát sinh, các module liên quan tự nhận được sự kiện và cập nhật theo, nên đội ngũ không phải sao chép số liệu qua lại giữa các file và các phần mềm khác nhau.`,
				],
				en: [
					context.problem.en,
					`That is exactly the gap the ${product.nameEn} module in MER Platform was built to close. ${product.descEn}`,
					`Instead of adding yet another disconnected tool to the daily login list, ${product.nameEn} lives inside the same system as MER sales, inventory, customers and reporting. Data is entered once where it originates and related modules receive the event and update themselves, so the team never copies figures between files and separate applications.`,
				],
			},
		},
		{
			heading: {
				vi: `${product.nameVi} giải quyết thế nào trong MER Platform`,
				en: `How ${product.nameEn} works inside MER Platform`,
			},
			paragraphs: {
				vi: [
					context.angle.vi,
					`Về mặt kỹ thuật, module ${product.nameVi} thuộc ${product.groupVi.toLowerCase()}, nằm ở lớp ${tier.vi} của MER Platform và cung cấp ${product.routes} route API RESTful có kiểm chứng đầu vào, phân quyền theo vai trò và ghi vết thao tác. Giao diện quản trị dùng chung chuẩn thiết kế của toàn hệ thống, song ngữ tiếng Việt và English, tìm kiếm không dấu, nên nhân viên học một module là dùng được các module còn lại mà không phải đào tạo lại từ đầu.`,
					`Điểm quan trọng là ${product.nameVi} không hoạt động đơn lẻ. Khi nghiệp vụ thay đổi trạng thái, các module liên quan trong cùng nền tảng nhận được thông tin ngay: báo cáo cập nhật, cảnh báo được gửi tới đúng người, và lịch sử thay đổi luôn truy vết được về người thao tác và thời điểm. Đây là khác biệt giữa một hệ thống tích hợp thật và một bộ công cụ ghép nối bằng xuất nhập file.`,
				],
				en: [
					context.angle.en,
					`Technically, the ${product.nameEn} module belongs to ${product.groupEn}, sits in the ${tier.en} layer of MER Platform and exposes ${product.routes} RESTful API routes with input validation, role-based permissions and audit trails. The admin interface shares one design standard across the system, in Vietnamese and English with diacritic-free search, so staff who learn one module can use the rest without retraining.`,
					`Crucially, ${product.nameEn} does not work in isolation. When a record changes state, related modules on the same platform hear about it immediately: reports update, alerts reach the right person, and every change stays traceable to who did it and when. That is the difference between a truly integrated system and a toolbox stitched together with file exports.`,
				],
			},
			bullets: {
				vi: product.featuresVi,
				en: product.featuresEn,
			},
		},
		{
			heading: {
				vi: `Tính năng chính của ${product.nameVi} mang lại lợi ích gì`,
				en: `What the key features of ${product.nameEn} deliver`,
			},
			paragraphs: {
				vi: product.featuresVi.map(
					(feature) =>
						`“${feature}” — tính năng này giúp đội vận hành giảm thao tác thủ công, hạn chế sai sót do nhập liệu và có số liệu đáng tin để ra quyết định ngay trong ngày thay vì chờ tổng hợp cuối kỳ. Khi quy mô tăng lên nhiều chi nhánh hoặc nhiều kênh bán, cách làm việc vẫn giữ nguyên, chỉ có dữ liệu là lớn dần theo doanh nghiệp.`,
				),
				en: product.featuresEn.map(
					(feature) =>
						`“${feature}” — this capability cuts manual work, reduces data-entry errors and gives the team trustworthy numbers for same-day decisions instead of end-of-period summaries. As the business grows to more branches or channels, the way of working stays the same; only the data grows with it.`,
				),
			},
		},
		{
			heading: {
				vi: `${product.nameVi} phù hợp với ngành nào`,
				en: `Which industries ${product.nameEn} fits`,
			},
			paragraphs: {
				vi: [
					`Trong thư viện giải pháp của MER, module ${product.nameVi} thường được chọn cho các ngành: ${industryNamesVi}. Mỗi ngành có đặc thù riêng về quy trình và cách khách hàng mua sắm, nhưng phần lõi nghiệp vụ của module giữ nguyên; điểm khác biệt nằm ở cấu hình, pack ngành đi kèm và giao diện frontend riêng theo Figma của từng doanh nghiệp.`,
					example
						? `Bạn có thể xem cách module này phối hợp với các module khác trong ví dụ mẫu “${example.name.vi}” trên trang Ví dụ của MER, nơi toàn bộ luồng từ khách hàng tới vận hành được mô tả theo một mô hình kinh doanh cụ thể.`
						: `Bạn có thể xem các mô hình kết hợp module theo ngành trên trang Ví dụ của MER, nơi mỗi blueprint mô tả trọn luồng từ khách hàng tới vận hành cho một loại hình kinh doanh cụ thể.`,
					project
						? `Ngoài ví dụ mẫu, đội MER cũng đã triển khai dự án thật “${project.name.vi}”, cho thấy cách nền tảng được áp dụng vào vận hành thực tế với yêu cầu và ràng buộc thật của doanh nghiệp.`
						: `Đội MER đã triển khai nhiều dự án thật trên cùng nền tảng, từ ERP bán lẻ tới website doanh nghiệp, nên quy trình áp dụng module vào vận hành thực tế đã được kiểm chứng qua thực tiễn chứ không chỉ trên bản vẽ.`,
				],
				en: [
					`In MER's solution library, the ${product.nameEn} module is commonly chosen for: ${industryNamesEn}. Each industry has its own processes and buying behaviour, but the module's core stays the same; the difference lies in configuration, the accompanying industry pack and each business's bespoke Figma frontend.`,
					example
						? `You can see how this module works with others in the “${example.name.en}” blueprint on MER's Examples page, where the full flow from customer to operations is described for one concrete business model.`
						: `You can explore industry module combinations on MER's Examples page, where each blueprint describes the full flow from customer to operations for a concrete business model.`,
					project
						? `Beyond blueprints, the MER team has also delivered the real project “${project.name.en}”, showing how the platform applies to live operations with real business constraints.`
						: `The MER team has delivered many real projects on the same platform, from retail ERP to business websites, so applying modules to live operations is proven in practice, not just on paper.`,
				],
			},
		},
		{
			heading: {
				vi: `Triển khai ${product.nameVi} trên MER Platform như thế nào`,
				en: `How ${product.nameEn} is deployed on MER Platform`,
			},
			paragraphs: {
				vi: [
					`MER Platform đi theo công thức CORE bắt buộc cộng pack ngành, module chọn thêm và lớp tuỳ biến cao nhất. Module ${product.nameVi} ở lớp ${tier.vi} được bật cho website hoặc hệ thống của doanh nghiệp mà không cần xây lại backend hay admin, không fork lõi, và có thể tắt hoặc nâng cấp theo từng đợt phát hành mà không mất dữ liệu đã vận hành.`,
					`Quy trình làm việc cùng team MER bắt đầu từ trao đổi trực tiếp để hiểu nghiệp vụ, sau đó thiết kế giao diện trên Figma, code tay frontend và backend tách bạch qua REST API, kiểm thử QA trên dữ liệu thật và bàn giao kèm hướng dẫn sử dụng song ngữ. Sau bàn giao, team hỗ trợ bảo trì dài hạn, theo dõi vận hành và bổ sung tính năng theo nhu cầu tăng trưởng của doanh nghiệp.`,
					`Nếu doanh nghiệp của bạn đang cân nhắc ${product.nameVi} hoặc một tổ hợp module quanh nó, cách nhanh nhất là inbox cho team MER để trao đổi trực tiếp tại Sài Gòn hoặc qua email: mô tả mô hình kinh doanh hiện tại, team sẽ đề xuất cấu hình module, phạm vi và lộ trình triển khai phù hợp với quy mô thật, không bán thừa tính năng không dùng tới.`,
				],
				en: [
					`MER Platform follows a mandatory CORE plus industry packs, optional modules and a top customisation layer. The ${product.nameEn} module, in the ${tier.en} layer, is switched on for a business's website or system without rebuilding the backend or admin, without forking the core, and can be disabled or upgraded release by release without losing operational data.`,
					`Working with the MER team starts with a direct conversation about the business, then Figma interface design, hand-coded frontend and backend cleanly separated over REST APIs, QA testing on real data and handover with bilingual user guides. After handover the team provides long-term maintenance, monitors operations and adds features as the business grows.`,
					`If your business is considering ${product.nameEn} or a module combination around it, the fastest path is to inbox the MER team and talk directly in Saigon or by email: describe your current business model and the team will propose a module configuration, scope and rollout plan that fits your real scale, without selling features you will not use.`,
				],
			},
		},
	];

	const faq = [
		{
			question: {
				vi: `Module ${product.nameVi} có dùng độc lập được không hay phải mua cả hệ thống?`,
				en: `Can the ${product.nameEn} module be used on its own, or must I buy the whole system?`,
			},
			answer: {
				vi: `${product.nameVi} nằm ở lớp ${tier.vi} của MER Platform. Doanh nghiệp bắt đầu với CORE bắt buộc rồi chọn thêm các module thật sự cần, trong đó có ${product.nameVi} nếu nghiệp vụ yêu cầu. Module có thể bật, tắt và nâng cấp theo nhu cầu mà không xây lại hệ thống và không mất dữ liệu.`,
				en: `${product.nameEn} sits in the ${tier.en} layer of MER Platform. A business starts with the mandatory CORE and adds only the modules it truly needs, including ${product.nameEn} when the operation requires it. Modules can be enabled, disabled and upgraded as needs change, without rebuilding the system or losing data.`,
			},
		},
		{
			question: {
				vi: `${product.nameVi} hỗ trợ những ngành nào và có tuỳ biến giao diện được không?`,
				en: `Which industries does ${product.nameEn} support, and can the interface be customised?`,
			},
			answer: {
				vi: `Module thường được dùng cho ${industryNamesVi}. Phần nghiệp vụ lõi giữ nguyên, còn giao diện khách hàng nhìn thấy được thiết kế riêng theo Figma cho từng doanh nghiệp và code tay 100%, frontend và backend tách bạch qua ${product.routes} route API của module.`,
				en: `The module is commonly used for ${industryNamesEn}. The core business logic stays the same, while the customer-facing interface is designed per business in Figma and hand-coded end to end, with frontend and backend cleanly separated through the module's ${product.routes} API routes.`,
			},
		},
		{
			question: {
				vi: `Sau bàn giao, ${product.nameVi} được bảo trì và hỗ trợ ra sao?`,
				en: `After handover, how is ${product.nameEn} maintained and supported?`,
			},
			answer: {
				vi: `Team MER gồm Design, Dev và QA hỗ trợ bảo trì dài hạn sau bàn giao: theo dõi vận hành, sửa lỗi, sao lưu dữ liệu và bổ sung tính năng theo đợt. Người dùng có hướng dẫn sử dụng song ngữ, liên hệ qua email hoặc form trên website, và có thể gặp trực tiếp tại Sài Gòn để trao đổi.`,
				en: `The MER team of Design, Dev and QA provides long-term maintenance after handover: operational monitoring, fixes, data backups and feature additions in waves. Users get bilingual guides, contact by email or the website form, and can meet in person in Saigon.`,
			},
		},
	];

	return {
		slug: product.slug,
		product,
		title: {
			vi: `${product.nameVi} là gì? | MER Platform`,
			en: `What is ${product.nameEn}? | MER Platform`,
		},
		description: {
			vi: `Module ${product.nameVi} (${product.routes} route API) trong MER Platform: ${product.descVi}`.slice(
				0,
				300,
			),
			en: `The ${product.nameEn} module (${product.routes} API routes) in MER Platform: ${product.descEn}`.slice(
				0,
				300,
			),
		},
		sections,
		faq,
		industrySlugs: industries.map((category) => category.slug),
		relatedSlugs: related,
	};
}

export const MODULE_ARTICLES: ModuleArticle[] =
	PRODUCTS.map(buildModuleArticle);

export function moduleArticleWordCount(
	article: ModuleArticle,
	language: "vi" | "en",
): number {
	const text = [
		...article.sections.flatMap((section) => [
			section.heading[language],
			...section.paragraphs[language],
			...(section.bullets?.[language] ?? []),
		]),
		...article.faq.flatMap((item) => [
			item.question[language],
			item.answer[language],
		]),
	].join(" ");
	return text.split(/\s+/).filter(Boolean).length;
}
