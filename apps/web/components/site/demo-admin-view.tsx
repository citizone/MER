"use client";

/**
 * Public read-only admin demo guide (/demo-admin).
 *
 * Entry is one-touch and credential-free: DemoEnterButton mints a
 * single-use 90-second ticket and the admin origin exchanges it for
 * a read-only demo session. No demo password is shown here or
 * shipped in any bundle; safety is the isolated demo tenant, the
 * read-only role, and the API guard refusing every write.
 */
import React from "react";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import site from "./site.module.css";
import demo from "./demo.module.css";
import { useLanguage, type Localized } from "./language";
import { DemoEnterButton } from "./demo-enter";
import { MESSENGER_URL, ZALO_URL } from "./ui";

const COPY = {
	kicker: {
		vi: "Demo công khai · Chỉ xem · Không cần đăng ký",
		en: "Public demo · View only · No sign-up",
	},
	title: {
		vi: "Vào thử trang admin MER ngay bây giờ",
		en: "Step inside the MER admin right now",
	},
	lead: {
		vi: "Bấm một chạm là vào thẳng dashboard demo — không đăng ký, không mật khẩu, không chờ kích hoạt. Xem toàn bộ đơn hàng, kho, CRM và báo cáo với dữ liệu mẫu thật trong hệ thống. Phiên demo chỉ xem: hệ thống chặn mọi thao tác tạo, sửa, xóa ngay ở backend nên bạn cứ bấm thử thoải mái, không sợ làm hỏng dữ liệu.",
		en: "One tap takes you straight into the demo dashboard — no sign-up, no password, no waiting for activation. Explore orders, inventory, CRM and reports on real sample data. The demo session is view-only: the backend itself refuses every create, edit and delete, so click around freely; nothing can be broken.",
	},
	enter: { vi: "Vào demo admin ngay", en: "Open the admin demo" },
	seePricing: { vi: "Xem bảng giá tham khảo", en: "See reference pricing" },
	credTitle: {
		vi: "Vào demo thế nào?",
		en: "How demo entry works",
	},
	credNote: {
		vi: "Bấm nút “Vào demo admin ngay” là hệ thống tự tạo phiên demo chỉ xem cho bạn trong vài giây. Phiên hết hạn thì quay lại đây bấm một chạm nữa là vào lại — không cần nhớ mật khẩu. Đừng đăng ký tài khoản mới để xem demo: tài khoản tự đăng ký phải chờ chủ tổ chức kích hoạt nên sẽ không vào được ngay.",
		en: "Tap “Open the admin demo” and the system creates your view-only demo session in seconds. When it expires, come back and tap once more — no password to remember. Do not register a new account to see the demo: self-registered accounts wait for owner activation and cannot sign in right away.",
	},
	step1: { vi: "1 chạm — không đăng ký, không mật khẩu", en: "One tap — no sign-up, no password" },
	step2: { vi: "Vào thẳng dashboard, dữ liệu mẫu thật", en: "Straight into the dashboard, real sample data" },
	step3: { vi: "Chỉ xem — backend chặn mọi thao tác ghi", en: "View-only — the backend blocks every write" },
	whatTitle: { vi: "Trong demo xem được gì?", en: "What can you see in the demo?" },
	whatLead: {
		vi: "Toàn bộ menu admin của MER ERP với dữ liệu mẫu của một doanh nghiệp bán lẻ: sản phẩm, đơn hàng nhiều kênh, tồn kho nhiều kho, khách hàng, nhân sự, kế toán và báo cáo. Dữ liệu là dữ liệu demo tách riêng, không phải dữ liệu khách thật.",
		en: "The complete MER ERP admin menu with sample data from a retail business: products, multi-channel orders, multi-warehouse stock, customers, HR, accounting and reports. It is isolated demo data, never a real customer's.",
	},
	flowTitle: {
		vi: "Luồng thử gợi ý trong 5 phút",
		en: "A suggested 5-minute tour",
	},
	readonlyTitle: {
		vi: "Vì sao demo chỉ xem?",
		en: "Why is the demo view-only?",
	},
	readonlyBody: {
		vi: "Để mọi người cùng vào một lúc mà dữ liệu luôn sạch cho người xem sau. Quyền ghi bị chặn ở máy chủ: thêm/sửa/xóa, duyệt đơn, đổi mật khẩu hay đổi quyền đều bị từ chối. Khi triển khai thật cho doanh nghiệp của bạn, tài khoản quản trị có đầy đủ quyền theo vai trò và dữ liệu là của riêng bạn.",
		en: "So everyone can look around at the same time while the data stays clean for the next visitor. Writes are refused by the server: creating, editing, deleting, approving orders, changing the password or roles are all blocked. In a real deployment for your business, admin accounts hold full role-based rights over your own data.",
	},
	ctaTitle: {
		vi: "Muốn admin như thế này cho doanh nghiệp của bạn?",
		en: "Want an admin like this for your business?",
	},
	ctaBody: {
		vi: "Nhắn cho Leader team dev MER để trao đổi quy mô, ngành hàng và lộ trình triển khai. Team ở Sài Gòn, gặp trực tiếp được, bảo trì dài hạn sau bàn giao.",
		en: "Message the MER dev team leader to talk through your scale, industry and rollout plan. The team is in Saigon, available to meet in person, with long-term maintenance after handover.",
	},
	ctaZalo: { vi: "Nhắn Zalo 093.878.8091", en: "Message on Zalo 093.878.8091" },
	ctaMessenger: { vi: "Nhắn Messenger", en: "Message on Messenger" },
	ctaBooking: { vi: "Đặt lịch tư vấn", en: "Book a consultation" },
} satisfies Record<string, Localized>;

const TOUR: { title: Localized; body: Localized }[] = [
	{
		title: { vi: "1 · Dashboard tổng quan", en: "1 · Overview dashboard" },
		body: {
			vi: "Mở trang chính sau đăng nhập: doanh thu, đơn hàng, cảnh báo tồn kho và việc cần xử lý trong ngày.",
			en: "Start on the home dashboard: revenue, orders, stock alerts and today's action queue.",
		},
	},
	{
		title: { vi: "2 · Đơn hàng & bán hàng", en: "2 · Orders & sales" },
		body: {
			vi: "Vào mục bán hàng/POS và đơn đa kênh, mở chi tiết một đơn để xem trạng thái giao hàng, thanh toán, hoàn trả.",
			en: "Open sales/POS and multi-channel orders; drill into an order to see delivery, payment and return states.",
		},
	},
	{
		title: { vi: "3 · Kho & sản phẩm", en: "3 · Inventory & products" },
		body: {
			vi: "Xem danh mục sản phẩm, tồn kho theo kho/chi nhánh và lịch sử nhập xuất. Thử tìm kiếm không dấu, ví dụ gõ “dien thoai”.",
			en: "Browse the catalogue, stock by warehouse/branch and movement history. Try accent-insensitive search, e.g. type “dien thoai”.",
		},
	},
	{
		title: { vi: "4 · CRM khách hàng", en: "4 · Customer CRM" },
		body: {
			vi: "Danh sách khách hàng, lịch sử mua, điểm tích lũy và phân nhóm chăm sóc.",
			en: "Customer list, purchase history, loyalty points and care segments.",
		},
	},
	{
		title: { vi: "5 · Báo cáo & kế toán", en: "5 · Reports & accounting" },
		body: {
			vi: "Báo cáo doanh thu, lãi lỗ, công nợ và sổ kế toán — số liệu khớp với đơn hàng bạn vừa xem ở bước 2.",
			en: "Revenue, profit, receivables and ledger reports — the numbers tie back to the orders from step 2.",
		},
	},
	{
		title: { vi: "6 · Đổi ngôn ngữ VI/EN", en: "6 · Switch VI/EN" },
		body: {
			vi: "Chuyển ngôn ngữ ngay trong admin để thấy toàn bộ giao diện song ngữ Việt–Anh, không cần tải lại trang.",
			en: "Switch the admin language in place to see the fully bilingual Vietnamese–English interface, no reload needed.",
		},
	},
];

export function DemoAdminView() {
	const { pick } = useLanguage();
	return (
		<>
			<section className={site.pageHero}>
				<div className={`${styles.container} ${site.pageHeroGrid}`}>
					<div>
						<p className={demo.kicker}>{pick(COPY.kicker)}</p>
						<h1 className={site.pageTitle}>{pick(COPY.title)}</h1>
						<p className={site.pageLead}>{pick(COPY.lead)}</p>
						<div className={site.heroActions}>
							<DemoEnterButton className={styles.btnGold}>
								{pick(COPY.enter)} →
							</DemoEnterButton>
							<Link href="/bang-gia" className={styles.btnBrown}>
								{pick(COPY.seePricing)}
							</Link>
						</div>
					</div>
					<div className={demo.credCard}>
						<h2>{pick(COPY.credTitle)}</h2>
						<ul>
							<li>{pick(COPY.step1)}</li>
							<li>{pick(COPY.step2)}</li>
							<li>{pick(COPY.step3)}</li>
						</ul>
						<p>{pick(COPY.credNote)}</p>
					</div>
				</div>
			</section>

			<section className={styles.section}>
				<div className={styles.container}>
					<div className={site.sectionHead}>
						<h2>{pick(COPY.whatTitle)}</h2>
					</div>
					<p className={demo.lead}>{pick(COPY.whatLead)}</p>
					<div className={site.sectionHead}>
						<h2>{pick(COPY.flowTitle)}</h2>
					</div>
					<ol className={demo.tourGrid}>
						{TOUR.map((step) => (
							<li key={step.title.vi} className={demo.tourCard}>
								<h3>{pick(step.title)}</h3>
								<p>{pick(step.body)}</p>
							</li>
						))}
					</ol>
					<div className={demo.noteCard}>
						<h2>{pick(COPY.readonlyTitle)}</h2>
						<p>{pick(COPY.readonlyBody)}</p>
					</div>
				</div>
			</section>

			<section className={`${styles.section} ${styles.sectionTint}`}>
				<div className={styles.container}>
					<div className={site.sectionHead}>
						<h2>{pick(COPY.ctaTitle)}</h2>
					</div>
					<p className={demo.lead}>{pick(COPY.ctaBody)}</p>
					<div className={site.heroActions}>
						<a
							href={ZALO_URL}
							target="_blank"
							rel="noopener noreferrer"
							className={styles.btnGold}
						>
							{pick(COPY.ctaZalo)}
						</a>
						<a
							href={MESSENGER_URL}
							target="_blank"
							rel="noopener noreferrer"
							className={styles.btnBrown}
						>
							{pick(COPY.ctaMessenger)}
						</a>
						<Link href="/dat-lich-tu-van" className={styles.btnBrown}>
							{pick(COPY.ctaBooking)}
						</Link>
					</div>
				</div>
			</section>
		</>
	);
}
