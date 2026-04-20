export const AFFILIATE_TREE_TITLE = "Cấp độ Affiliate";

export const AFFILIATE_TREE_BREADCRUMBS = [
  { text: "Cộng tác viên", href: "/affiliate" },
  { text: "Cấp độ Affiliate", active: true },
];

export const AFFILIATE_TREE_DEPTH_OPTIONS = [
  { value: 3, text: "3 cấp" },
  { value: 5, text: "5 cấp" },
  { value: 8, text: "8 cấp" },
  { value: 12, text: "12 cấp" },
  { value: 20, text: "20 cấp" },
  { value: 25, text: "25 cấp" },
];

export const AFFILIATE_TREE_STATUS_OPTIONS = [
  { value: "all", text: "Tất cả trạng thái" },
  { value: "active", text: "Đang hoạt động" },
  { value: "pending", text: "Chờ duyệt" },
  { value: "approved", text: "Đã duyệt" },
  { value: "inactive", text: "Ngưng hoạt động" },
  { value: "rejected", text: "Từ chối" },
];

export const AFFILIATE_TREE_ROLE_OPTIONS = [
  { value: "all", text: "Tất cả vai trò" },
  { value: "affiliate", text: "Cộng tác viên" },
  { value: "admin", text: "Quản trị viên" },
  { value: "customer", text: "Khách hàng" },
];

export const AFFILIATE_TREE_NODE_TYPE_OPTIONS = [
  { value: "all", text: "Tất cả" },
  { value: "has-children", text: "Có cấp dưới" },
  { value: "leaf", text: "Chỉ cấp cuối " },
];

export const AFFILIATE_TREE_RELATION_OPTIONS = [
  { value: "all", text: "Mọi quan hệ" },
  { value: "self", text: "Chỉ người đang chọn" },
  { value: "upline", text: "Chỉ cấp trên" },
  { value: "downline", text: "Chỉ cấp dưới" },
  { value: "related", text: "Cấp trên + cấp dưới" },
];
