import type { Metadata } from "next";
import { DemoAdminView } from "../../components/site/demo-admin-view";
import { pageMetadata } from "../../components/site/seo";

/**
 * Public read-only admin demo guide. Entry is one-touch and
 * credential-free (single-use ticket exchanged on the admin
 * origin); the demo lives in an isolated organisation with seeded
 * sample data, and the API session guard refuses every write from
 * a demo session. SiteShell wraps this page via app/layout.
 */
export const metadata: Metadata = pageMetadata({
	title: "Demo admin MER — vào xem thử, không cần đăng ký",
	description:
		"Vào một chạm trang quản trị MER ERP demo chỉ xem: dashboard, đơn hàng, kho, CRM và báo cáo trên dữ liệu mẫu. Không đăng ký, không mật khẩu, không sửa/xóa được dữ liệu.",
	path: "/demo-admin",
	image: "/images/mer-wide-img-erp-dashboard.svg",
	imageAlt: "Trang quản trị MER ERP — demo công khai chỉ xem",
});

export default function DemoAdminPage() {
	return <DemoAdminView />;
}
