"use client";

/**
 * Bilingual explanation sections for the cost estimator: why the
 * number is only a rough reference, what the real price depends on,
 * the risks behind "good and cheap", and where the money actually
 * goes when one quote is far above another.
 */
import React from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import site from "./site.module.css";
import { useLanguage } from "./language";
import type { Localized } from "./content";
import { imageFit } from "./images";

const L = (vi: string, en: string): Localized => ({ vi, en });

export const ESTIMATOR_FAQ: { question: Localized; answer: Localized }[] = [
	{
		question: L(
			"Ước tính này có phải báo giá chốt không?",
			"Is this estimate a final quote?",
		),
		answer: L(
			"Không. Đây là ước tính sơ theo mặt bằng thị trường Việt Nam và phạm vi bạn chọn, để bạn biết khoảng ngân sách nên chuẩn bị. Giá thực tế phụ thuộc yêu cầu cụ thể của từng doanh nghiệp và chỉ chốt bằng văn bản sau buổi khảo sát miễn phí, khi phạm vi, Figma và tính năng đã rõ.",
			"No. This is a rough estimate at Vietnamese market rates for the scope you picked, so you know what budget to prepare. The real price depends on each business's exact requirements and is only fixed in writing after a free discovery session, once scope, Figma and features are clear.",
		),
	},
	{
		question: L(
			"Vì sao có nơi báo vài triệu, nơi báo vài trăm triệu cho cùng một website?",
			"Why do quotes for the same website range from a few million to hundreds of millions?",
		),
		answer: L(
			"Vì thứ được bán khác nhau: mẫu có sẵn thay logo, thiết kế riêng theo Figma, hay hệ thống có backend, kho, thanh toán, phân quyền và bảo trì. Nhìn qua giao diện có thể giống nhau, nhưng dữ liệu, bảo mật, tốc độ, SEO và khả năng mở rộng phía sau chênh nhau rất xa. Hãy so danh sách tính năng và trách nhiệm sau bàn giao, đừng chỉ so con số tổng.",
			"Because what is being sold differs: a ready template with your logo, a bespoke Figma design, or a system with backend, inventory, payments, permissions and maintenance. The interface may look similar, while data, security, speed, SEO and room to grow behind it differ enormously. Compare the feature list and after-handover responsibility, not just the total.",
		),
	},
	{
		question: L(
			"Ngân sách nhỏ nhất MER nhận là bao nhiêu?",
			"What is the smallest budget MER accepts?",
		),
		answer: L(
			"Từ 3 triệu VNĐ cho nhu cầu nhỏ nhất với phạm vi hẹp và rõ ràng, ví dụ một trang giới thiệu/landing gọn. Phạm vi càng lớn — TMĐT, app, CRM/ERP nhiều chi nhánh, tích hợp sâu — ngân sách càng tăng, hệ thống doanh nghiệp lớn có thể tới vài tỷ VNĐ. MER tư vấn bậc vừa sức trước, không ép gói lớn.",
			"From VND 3 million for the smallest need with a narrow, clear scope, such as a compact landing/intro page. The larger the scope — e-commerce, apps, multi-branch CRM/ERP, deep integrations — the higher the budget, and large enterprise systems can reach several billion VND. MER advises the right-sized tier first and never pushes a bigger package.",
		),
	},
	{
		question: L(
			"Làm sao để chi phí thấp mà vẫn an toàn?",
			"How can I keep costs low yet safe?",
		),
		answer: L(
			"Thu hẹp phạm vi giai đoạn một, dùng module CORE/pack sẵn có của MER thay vì xây lại, chốt Figma trước khi code, và đầu tư theo giai đoạn: đủ dùng hôm nay, mở rộng ngày mai trên cùng nền tảng. Rẻ an toàn là rẻ nhờ tái sử dụng và phạm vi rõ, không phải rẻ nhờ cắt kiểm thử, bảo mật hay bảo trì.",
			"Narrow phase-one scope, reuse MER's CORE/pack modules instead of rebuilding, lock the Figma before coding, and invest in phases: enough for today, expandable tomorrow on the same platform. Safe cheap comes from reuse and clear scope, not from cutting testing, security or maintenance.",
		),
	},
];

const SECTIONS: {
	image: string;
	alt: Localized;
	title: Localized;
	lead: Localized;
	items: { vi: string[]; en: string[] };
}[] = [
	{
		image: "/images/mer-wide-pain-cost-saving.svg",
		alt: L(
			"Minh họa tiết kiệm chi phí đầu tư website và hệ thống quản trị",
			"Illustration of saving on website and management-system investment",
		),
		title: L(
			"Vì sao đây chỉ là ước tính sơ?",
			"Why is this only a rough estimate?",
		),
		lead: L(
			"Cùng một câu 'làm website bán hàng' có thể là một trang gọn vài triệu hoặc một hệ thống TMĐT nối kho, POS, CRM hàng trăm triệu. Công cụ này neo theo mặt bằng thị trường Việt Nam để bạn chuẩn bị ngân sách đúng bậc, còn con số chốt cần nhìn vào yêu cầu thật của doanh nghiệp bạn.",
			"The same words 'build a sales website' can mean a compact page for a few million or an e-commerce system wired to inventory, POS and CRM for hundreds of millions. This tool anchors to Vietnamese market rates so you prepare the right budget tier; the final number needs your business's real requirements.",
		),
		items: {
			vi: [
				"Từ 3 triệu VNĐ cho nhu cầu nhỏ nhất, phạm vi hẹp và rõ ràng",
				"Website doanh nghiệp và TMĐT ở bậc chục tới hơn trăm triệu tùy Figma và tính năng",
				"App, CRM/ERP và nền tảng riêng từ hàng chục triệu tới vài tỷ khi nhiều chi nhánh, tích hợp sâu",
				"Báo giá chốt chỉ sau khảo sát: phạm vi, Figma, dữ liệu và tiến độ được ghi rõ bằng văn bản",
			],
			en: [
				"From VND 3 million for the smallest need with a narrow, clear scope",
				"Company and e-commerce websites in the tens to over a hundred million depending on Figma and features",
				"Apps, CRM/ERP and custom platforms from tens of millions to several billion with many branches and deep integrations",
				"A final quote only after discovery: scope, Figma, data and timeline written down clearly",
			],
		},
	},
	{
		image: "/images/mer-wide-pain-erp-command.svg",
		alt: L(
			"Minh họa dashboard điều hành ERP quyết định chi phí hệ thống",
			"Illustration of an ERP command dashboard driving system cost",
		),
		title: L(
			"Giá thực tế phụ thuộc yêu cầu nào?",
			"What does the real price depend on?",
		),
		lead: L(
			"Không có hai doanh nghiệp giống hệt nhau. Bảy yếu tố dưới đây quyết định phần lớn chênh lệch giữa các báo giá, và cũng là danh sách MER khảo sát cùng bạn trước khi chốt giá.",
			"No two businesses are identical. The seven factors below drive most of the gap between quotes, and they are exactly what MER surveys with you before fixing a price.",
		),
		items: {
			vi: [
				"Phạm vi: số trang/màn hình, số vai trò người dùng, số chi nhánh và kho",
				"Thiết kế Figma: mẫu chỉnh sửa, thiết kế riêng theo thương hiệu hay trải nghiệm cao cấp",
				"Tính năng nghiệp vụ: bán hàng, kho, CRM, kế toán, phê duyệt, báo cáo, KPI nhân viên",
				"Dữ liệu: chuyển dữ liệu cũ, chuẩn hóa sản phẩm/khách hàng, phân quyền và sao lưu",
				"Tích hợp: thanh toán, vận chuyển, sàn TMĐT, hóa đơn điện tử, API đối tác",
				"Tiến độ và bảo trì: làm gấp, đào tạo, bảo hành và đồng hành vận hành dài hạn",
			],
			en: [
				"Scope: pages/screens, user roles, branches and warehouses",
				"Figma design: adapted template, bespoke brand design or premium experience",
				"Business features: sales, inventory, CRM, accounting, approvals, reports, staff KPIs",
				"Data: migrating old data, standardising products/customers, permissions and backups",
				"Integrations: payments, shipping, marketplaces, e-invoices, partner APIs",
				"Timeline and maintenance: rush delivery, training, warranty and long-term operations support",
			],
		},
	},
	{
		image: "/images/mer-wide-pain-cheap-trap.svg",
		alt: L(
			"Minh họa bẫy giá rẻ khi làm website và phần mềm doanh nghiệp",
			"Illustration of the cheap trap in website and business software",
		),
		title: L(
			"Ngon bổ rẻ: rủi ro thật là gì?",
			"Good and cheap: what are the real risks?",
		),
		lead: L(
			"Ai cũng thích ngon bổ rẻ, và rẻ đúng chỗ là điều tốt. Rủi ro chỉ xuất hiện khi giá rẻ đạt được bằng cách cắt đi những phần không nhìn thấy lúc bàn giao — rồi doanh nghiệp trả lại gấp nhiều lần về sau.",
			"Everyone likes good and cheap, and cheap in the right place is great. Risk appears only when the low price is achieved by cutting the parts you cannot see at handover — then the business pays many times over later.",
		),
		items: {
			vi: [
				"Làm lại từ đầu khi cần mở rộng, vì nền tảng chắp vá không gánh nổi nghiệp vụ thật",
				"Mất dữ liệu khách/đơn hàng vì không sao lưu, phân quyền lỏng, nhân viên nghỉ là mất lịch sử",
				"Bảo mật yếu: plugin/theme không cập nhật, tài khoản dùng chung, không nhật ký ai đã làm gì",
				"SEO và tốc độ yếu: trang chậm, cấu trúc rối, Google khó index, quảng cáo tốn mà không ra đơn",
				"Phụ thuộc một người hoặc một nền tảng thuê bao: muốn đổi là mất dữ liệu, mất quyền chủ động",
				"Chi phí ẩn: phí tính năng lẻ, phí theo user/chi nhánh tăng dần, sửa lỗi tính tiền từng lần",
			],
			en: [
				"Rebuilding from scratch when you need to grow, because patchwork cannot carry real operations",
				"Losing customer/order data with no backups, loose permissions and history walking out with staff",
				"Weak security: unpatched plugins/themes, shared accounts, no audit log of who did what",
				"Weak SEO and speed: slow pages, tangled structure, poor Google indexing, ad spend without orders",
				"Dependence on one person or a rental platform: switching means losing data and control",
				"Hidden costs: per-feature fees, growing per-user/branch fees, paying for every fix",
			],
		},
	},
	{
		image: "/images/mer-wide-pain-saigon-consult.svg",
		alt: L(
			"Minh họa gặp gỡ tư vấn tại Sài Gòn về chi phí dự án",
			"Illustration of a Saigon consultation about project cost",
		),
		title: L(
			"Vì sao nơi mắc, nơi rẻ — tiền nằm ở đâu?",
			"Why is one place expensive and another cheap — where does the money go?",
		),
		lead: L(
			"Tiền không nằm ở vài trang giao diện. Nó nằm ở đội ngũ và nền tảng phía sau: người thiết kế, người code, người kiểm thử, kiến trúc để hệ thống lớn lên không vỡ, và trách nhiệm bảo trì sau ngày ra mắt.",
			"The money is not in a few interface pages. It is in the team and platform behind them: designers, developers, testers, an architecture that grows without breaking, and maintenance responsibility after launch day.",
		),
		items: {
			vi: [
				"Design/Dev/QA đủ vai trò thay vì một người làm tất cả và tự kiểm tra chính mình",
				"Code tay theo Figma, Frontend/Backend rõ ràng qua API, không theme/plugin chắp vá",
				"CORE + pack ngành + module tái sử dụng: trả tiền một lần cho nền tảng dùng nhiều năm",
				"Kiểm thử, bảo mật, sao lưu và phân quyền được làm từ đầu, không vá sau sự cố",
				"Bảo hành, bảo trì dài hạn và gặp trực tiếp tại Sài Gòn khi cần trao đổi mặt đối mặt",
			],
			en: [
				"A full Design/Dev/QA team instead of one person doing and checking everything alone",
				"Hand-coded from Figma with a clean Frontend/Backend API split, no patchwork themes/plugins",
				"CORE + industry packs + reusable modules: pay once for a platform used for years",
				"Testing, security, backups and permissions built in from day one, not patched after incidents",
				"Warranty, long-term maintenance and face-to-face meetings in Saigon when needed",
			],
		},
	},
];

export function EstimatorGuide() {
	const { pick, language } = useLanguage();
	return (
		<>
			{SECTIONS.map((section, index) => (
				<section
					key={section.title.vi}
					className={`${styles.section} ${index % 2 ? styles.sectionTint : ""}`}
				>
					<div className={styles.container}>
						<div className={site.storyRow}>
							<div>
								<p className={styles.kickerDark}>
									{language === "vi"
										? "Hiểu đúng về giá"
										: "Understanding price"}
								</p>
								<h2 className={styles.h2}>{pick(section.title)}</h2>
								<p className={styles.lead}>{pick(section.lead)}</p>
								<ul className={site.featureList}>
									{section.items[language].map((item) => (
										<li key={item}>
											<span className={site.dot}>✓</span>
											<span>{item}</span>
										</li>
									))}
								</ul>
							</div>
							<figure className={site.heroVisual}>
<Link href="/bang-gia" className={site.imgLink} aria-label={pick(section.alt)}>
								<Image
									src={section.image}
									data-fit={imageFit(section.image)}
									alt={pick(section.alt)}
									width={800}
									height={600}
									sizes="(max-width: 900px) 92vw, 520px"
								/>
							</Link>
</figure>
						</div>
					</div>
				</section>
			))}
			<section className={styles.section}>
				<div className={styles.container}>
					<p className={styles.kickerDark}>
						{language === "vi" ? "Đọc thêm về giá" : "Read more on pricing"}
					</p>
					<h2 className={styles.h2}>
						{language === "vi"
							? "Câu hỏi thường gặp về chi phí"
							: "Frequently asked cost questions"}
					</h2>
					<div className={site.prose}>
						{ESTIMATOR_FAQ.map((item) => (
							<React.Fragment key={item.question.vi}>
								<h3>{pick(item.question)}</h3>
								<p>{pick(item.answer)}</p>
							</React.Fragment>
						))}
					</div>
					<div className={site.heroActions}>
						<Link href="/bang-gia" className={styles.btnGold}>
							{language === "vi" ? "Xem bảng giá theo gói" : "See package pricing"}
						</Link>
						<Link
							href="/bai-viet/ngon-bo-re-lam-website-rui-ro-gi"
							className={styles.btnBrown}
						>
							{language === "vi"
								? "Đọc bài: ngon bổ rẻ rủi ro gì?"
								: "Read: the risks of good-and-cheap"}
						</Link>
						<Link href="/dat-lich-tu-van" className={styles.btnBrown}>
							{language === "vi" ? "Đặt lịch tư vấn" : "Book a consultation"}
						</Link>
					</div>
				</div>
			</section>
		</>
	);
}
