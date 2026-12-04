import React from "react";
import ComingSoon from "@/components/mer/ComingSoon";

// Placeholder route for every MER business area (FE-02). The sidebar menu
// (src/layouts/Layouts/LayoutMenuData.tsx) links here; each section gets
// its real screen in FE-05..FE-15 and its REST wiring in the FEA cards.
const TITLES: Record<string, string> = {
  catalog: "Sản phẩm & biến thể",
  pim: "PIM — thuộc tính & nội dung",
  "product-seo": "SEO sản phẩm",
  pos: "POS bán hàng",
  "trade-in": "Thu cũ đổi mới",
  orders: "Đơn hàng & đổi trả",
  crm: "CRM — Khách hàng",
  accounting: "Kế toán",
  finance: "Công nợ & trả góp",
  purchasing: "Mua hàng",
  warehouse: "Kho vận (WMS)",
  inventory: "Tồn kho",
  hrm: "Nhân sự & lương",
  performance: "Hiệu suất",
  projects: "Dự án & công việc",
  approvals: "Tài liệu & phê duyệt",
  omnichannel: "Omnichannel",
  b2b: "Bán sỉ B2B",
  delivery: "Giao hàng & COD",
  services: "Dịch vụ & đặt lịch",
  fnb: "F&B & bếp",
  manufacturing: "Sản xuất & chất lượng",
  assets: "Tài sản & bảo trì",
  marketing: "Marketing & khuyến mãi",
  support: "Hỗ trợ & bảo hành",
  reporting: "Báo cáo & cảnh báo",
  bi: "BI & ngân sách",
  okr: "Chiến lược & OKR",
  executive: "Không gian điều hành",
  "user-accounts": "Người dùng & phân quyền",
  audit: "Nhật ký & audit",
  integrations: "Tích hợp & hóa đơn",
  automation: "Tự động hóa & API",
  governance: "Đa công ty",
  "industry-packs": "Gói ngành (Industry packs)",
};

export default async function MerSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const title = TITLES[section] ?? "MER";
  return <ComingSoon title={title} section={section} />;
}
