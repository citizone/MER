function withDefaults(item) {
  return {
    keywords: [],
    matchPaths: [],
    ...item,
  };
}

export const ADMIN_NAV_SECTIONS = [
  {
    id: "dashboard",
    sidebarId: "sidebarDashboard",
    title: "Bảng Điều Khiển",
    icon: "ri-dashboard-2-line",
    items: [
      withDefaults({
        id: "admin-dashboard",
        label: "Bảng điều khiển Admin",
        to: "/admin/dashboard",
        icon: "ri-home-5-line",
        description: "Tổng quan vận hành hệ thống",
        keywords: ["dashboard", "overview", "bao cao", "thong ke"],
      }),
      withDefaults({
        id: "system-access-hub",
        label: "Tổng quan",
        to: "/admin/senci/system-access",
        icon: "ri-layout-grid-line",
        description: "Truy cập nhanh các bảng phân quyền",
        keywords: ["system access", "phan quyen", "hub"],
      }),
    ],
  },
  {
    id: "orders",
    sidebarId: "sidebarOrders",
    title: "Orders",
    icon: "ri-shopping-bag-3-line",
    items: [
      withDefaults({
        id: "orders",
        label: "Đơn hàng",
        to: "/orders",
        icon: "ri-shopping-bag-3-line",
        description: "Đơn hàng",
        keywords: ["order", "don hang", "checkout"],
        matchPaths: ["/admin/data/orders"],
      }),
      withDefaults({
        id: "order-items",
        label: "Chi tiết đơn",
        to: "/order-items",
        icon: "ri-list-check-3",
        description: "Dòng sản phẩm trong đơn",
        keywords: ["order item", "chi tiet don"],
        matchPaths: ["/admin/data/order-items"],
      }),
      withDefaults({
        id: "discounts",
        label: "Mã giảm giá",
        to: "/discounts",
        icon: "ri-coupon-3-line",
        description: "Coupon và promotion cho checkout",
        keywords: ["discount", "coupon", "promotion", "voucher", "ma giam gia"],
        matchPaths: ["/admin/data/discounts", "/admin/ecommerce/discounts"],
      }),
      withDefaults({
        id: "carts",
        label: "Giỏ hàng",
        to: "/carts",
        icon: "ri-shopping-cart-2-line",
        description: "Theo dõi cart user/guest",
        keywords: ["cart", "gio hang"],
        matchPaths: ["/admin/data/carts"],
      }),
      withDefaults({
        id: "cart-items",
        label: "Sản phẩm trong giỏ",
        to: "/cart-items",
        icon: "ri-shopping-basket-line",
        description: "Chi tiết cart items",
        keywords: ["cart items", "san pham gio hang"],
        matchPaths: ["/admin/data/cart-items"],
      }),
      withDefaults({
        id: "order-logs",
        label: "Nhật ký đơn hàng",
        to: "/order-logs",
        icon: "ri-file-chart-line",
        description: "Log đơn hàng",
        keywords: ["order logs", "log don hang"],
        matchPaths: ["/admin/data/order-logs"],
      }),
    ],
  },
  {
    id: "product",
    sidebarId: "sidebarProduct",
    title: "Product",
    icon: "ri-price-tag-3-line",
    items: [
      withDefaults({
        id: "products",
        label: "Sản phẩm",
        to: "/products",
        icon: "ri-price-tag-3-line",
        description: "Sản phẩm",
        keywords: ["product", "san pham", "catalog"],
        matchPaths: ["/admin/data/products"],
      }),
      withDefaults({
        id: "categories",
        label: "Danh mục",
        to: "/categories",
        icon: "ri-layout-grid-line",
        description: "Danh mục sản phẩm",
        keywords: ["category", "danh muc", "taxonomy"],
        matchPaths: ["/admin/data/categories"],
      }),
      withDefaults({
        id: "product-activity-logs",
        label: "Nhật ký sản phẩm",
        to: "/product-activity-logs",
        icon: "ri-file-list-2-line",
        description: "Log thao tác sản phẩm",
        keywords: ["product logs", "log san pham"],
        matchPaths: ["/admin/data/product-activity-logs"],
      }),
      withDefaults({
        id: "category-activity-logs",
        label: "Nhật ký danh mục",
        to: "/category-activity-logs",
        icon: "ri-layout-grid-line",
        description: "Log thao tác danh mục",
        keywords: ["category logs", "log danh muc"],
        matchPaths: ["/admin/data/category-activity-logs"],
      }),
      withDefaults({
        id: "product-category-activity-logs",
        label: "Nhật ký DM sản phẩm",
        to: "/product-category-activity-logs",
        icon: "ri-stack-line",
        description: "Log thao tác product-categories",
        keywords: ["product category logs", "log phan loai"],
        matchPaths: ["/admin/data/product-category-activity-logs"],
      }),
    ],
  },
  {
    id: "payment",
    sidebarId: "sidebarPayment",
    title: "Payment",
    icon: "ri-bank-card-line",
    items: [
      withDefaults({
        id: "payments",
        label: "Thanh toán",
        to: "/payments",
        icon: "ri-bank-card-line",
        description: "Thanh toán",
        keywords: ["payment", "transaction", "thanh toan"],
        matchPaths: ["/admin/data/payments"],
      }),
      withDefaults({
        id: "payment-methods",
        label: "Phương thức thanh toán",
        to: "/payment-methods",
        icon: "ri-bank-card-line",
        description: "Danh sách payment method",
        keywords: ["payment methods", "gateway"],
        matchPaths: ["/admin/data/payment-methods"],
      }),
      withDefaults({
        id: "payment-settings",
        label: "Thiết lập thanh toán",
        to: "/payment-settings",
        icon: "ri-settings-4-line",
        description: "Cấu hình payment key/value",
        keywords: ["payment settings", "bank info"],
        matchPaths: ["/admin/data/payment-settings"],
      }),
      withDefaults({
        id: "payment-logs",
        label: "Nhật ký thanh toán",
        to: "/payment-logs",
        icon: "ri-file-chart-line",
        description: "Log payment gateway",
        keywords: ["payment logs", "log thanh toan"],
        matchPaths: ["/admin/data/payment-logs"],
      }),
    ],
  },
  {
    id: "content",
    sidebarId: "sidebarContent",
    title: "Content",
    icon: "ri-article-line",
    items: [
      withDefaults({
        id: "blogs",
        label: "Bài viết",
        to: "/blogs",
        icon: "ri-article-line",
        description: "Nội dung blog",
        keywords: ["blog", "content", "bai viet"],
        matchPaths: ["/admin/data/blogs"],
      }),
      withDefaults({
        id: "blog-categories",
        label: "Danh mục blog",
        to: "/blog-categories",
        icon: "ri-folder-2-line",
        description: "Phân loại bài viết blog",
        keywords: ["blog categories", "danh muc blog"],
        matchPaths: ["/admin/data/blog-categories"],
      }),
      withDefaults({
        id: "blog-tags",
        label: "Tag blog",
        to: "/blog-tags",
        icon: "ri-price-tag-3-line",
        description: "Tag cho bài viết blog",
        keywords: ["blog tags", "tag blog"],
        matchPaths: ["/admin/data/blog-tags"],
      }),
      withDefaults({
        id: "blog-post-categories",
        label: "Map blog-category",
        to: "/blog-post-categories",
        icon: "ri-node-tree",
        description: "Pivot bài viết - danh mục",
        keywords: ["blog post category", "pivot"],
        matchPaths: ["/admin/data/blog-post-categories"],
      }),
      withDefaults({
        id: "blog-post-tags",
        label: "Map blog-tag",
        to: "/blog-post-tags",
        icon: "ri-links-line",
        description: "Pivot bài viết - tag",
        keywords: ["blog post tag", "pivot"],
        matchPaths: ["/admin/data/blog-post-tags"],
      }),
      withDefaults({
        id: "contact",
        label: "Liên hệ",
        to: "/contact",
        icon: "ri-contacts-book-3-line",
        description: "Liên hệ",
        keywords: ["contact", "lien he", "form"],
        matchPaths: ["/admin/data/contact"],
      }),
    ],
  },
  {
    id: "affiliate",
    sidebarId: "sidebarAffiliate",
    title: "Affiliate",
    icon: "ri-share-forward-line",
    items: [
      withDefaults({
        id: "affiliate-applications",
        label: "Affiliate ứng tuyển",
        to: "/affiliate",
        icon: "ri-share-forward-line",
        description: "Hồ sơ đăng ký affiliate",
        keywords: ["affiliate", "applications", "referral", "hoa hong"],
        matchPaths: ["/admin/data/affiliate", "/admin/data/affiliate-applications"],
      }),
      withDefaults({
        id: "affiliate-links",
        label: "Affiliate links",
        to: "/affiliate-links",
        icon: "ri-links-line",
        description: "Theo dõi link và coupon affiliate",
        keywords: ["affiliate links", "coupon", "short code", "referral link"],
        matchPaths: ["/admin/data/affiliate-links"],
      }),
      withDefaults({
        id: "affiliate-commissions",
        label: "Affiliate hoa hồng",
        to: "/affiliate-commissions",
        icon: "ri-coins-line",
        description: "Theo dõi commission theo đơn hàng",
        keywords: ["affiliate commission", "hoa hong", "commission"],
        matchPaths: ["/admin/data/affiliate-commissions"],
      }),
      withDefaults({
        id: "affiliate-payouts",
        label: "Affiliate chi trả",
        to: "/affiliate-payouts",
        icon: "ri-money-dollar-circle-line",
        description: "Quản lý payout affiliate",
        keywords: ["affiliate payout", "chi tra", "withdraw"],
        matchPaths: ["/admin/data/affiliate-payouts"],
      }),
      withDefaults({
        id: "affiliate-rates",
        label: "Affiliate tỉ lệ",
        to: "/affiliate-rates",
        icon: "ri-line-chart-line",
        description: "Bảng tỉ lệ hoa hồng đa tầng",
        keywords: ["affiliate rates", "commission rates", "level rates"],
        matchPaths: ["/admin/data/affiliate-rates"],
      }),
      withDefaults({
        id: "affiliate-settings",
        label: "Affiliate settings",
        to: "/affiliate-settings",
        icon: "ri-settings-5-line",
        description: "Cấu hình chương trình affiliate",
        keywords: ["affiliate settings", "commission config"],
        matchPaths: ["/admin/data/affiliate-settings"],
      }),
      withDefaults({
        id: "affiliate-tree",
        label: "Affiliate tree",
        to: "/affiliate-tree",
        icon: "ri-node-tree",
        description: "Xem cây cấp trên/cấp dưới affiliate",
        keywords: ["affiliate tree", "network", "upline", "downline"],
        matchPaths: ["/admin/data/affiliate-tree"],
      }),
      // withDefaults({
      //   id: "affiliate-transfer",
      //   label: "Chuyển tuyến Affiliate",
      //   to: "/affiliate-transfer",
      //   icon: "ri-shuffle-line",
      //   description: "Chuyển user sang tuyến affiliate mới",
      //   keywords: ["affiliate transfer", "move affiliate", "chuyen tuyen", "doi nguoi gioi thieu"],
      //   matchPaths: ["/admin/data/affiliate-transfer"],
      // }),
    ],
  },
  {
    id: "customers",
    sidebarId: "sidebarCustomers",
    title: "Customers",
    icon: "ri-team-line",
    items: [
      withDefaults({
        id: "customers",
        label: "Khách hàng",
        to: "/customers",
        icon: "ri-user-3-line",
        description: "Danh sách khách hàng",
        keywords: ["customer", "khach hang", "user"],
        matchPaths: ["/admin/data/customers"],
      }),
      withDefaults({
        id: "customer-activity-logs",
        label: "Nhật ký khách hàng",
        to: "/customer-activity-logs",
        icon: "ri-user-search-line",
        description: "Lịch sử thao tác khách hàng",
        keywords: ["customer logs", "activity logs"],
        matchPaths: ["/admin/data/customer-activity-logs"],
      }),
    ],
  },
  {
    id: "users",
    sidebarId: "sidebarUsers",
    title: "Users",
    icon: "ri-user-settings-line",
    items: [
      withDefaults({
        id: "users",
        label: "Người dùng",
        to: "/users",
        icon: "ri-user-settings-line",
        description: "Tài khoản admin",
        keywords: ["users", "admin users", "tai khoan"],
        matchPaths: ["/admin/core/users", "/core/users"],
      }),
      withDefaults({
        id: "roles",
        label: "Vai trò",
        to: "/roles",
        icon: "ri-shield-user-line",
        description: "Vai trò hệ thống",
        keywords: ["roles", "vai tro", "acl"],
        matchPaths: ["/admin/core/roles", "/core/roles"],
      }),
      withDefaults({
        id: "permissions",
        label: "Quyền hạn",
        to: "/permissions",
        icon: "ri-key-2-line",
        description: "Quyền truy cập",
        keywords: ["permissions", "quyen", "policy"],
        matchPaths: ["/admin/core/permissions", "/core/permissions"],
      }),
      withDefaults({
        id: "audit-logs",
        label: "Nhật ký hệ thống",
        to: "/audit-logs",
        icon: "ri-file-list-3-line",
        description: "Nhật ký hệ thống",
        keywords: ["logs", "audit", "nhat ky"],
        matchPaths: ["/admin/core/audit-logs", "/core/audit-logs"],
      }),
    ],
  },
  {
    id: "settings",
    sidebarId: "sidebarSettings",
    title: "Setting",
    icon: "ri-settings-3-line",
    items: [
      withDefaults({
        id: "frontend-settings",
        label: "Frontend-Setting",
        to: "/frontend-settings",
        icon: "ri-global-line",
        description: "Cấu hình frontend-public",
        keywords: ["frontend", "public", "seo", "page", "frontend-setting"],
        matchPaths: ["/admin/data/frontend-settings"],
      }),
      withDefaults({
        id: "admin-settings",
        label: "Cài đặt Admin",
        to: "/admin/settings",
        icon: "ri-settings-4-line",
        description: "Cài đặt admin-main",
        keywords: ["admin settings", "cai dat", "system settings"],
      }),
      withDefaults({
        id: "profile",
        label: "Hồ sơ",
        to: "/profile",
        icon: "ri-account-circle-line",
        description: "Thông tin người dùng",
        keywords: ["profile", "balance", "tai khoan"],
        matchPaths: [
          "/profile",
          "/pages/profile",
          "/pages/profile-setting",
          "/pages/settings/profile",
        ],
      }),
    ],
  },
];

export const ADMIN_NAV_SEARCH_SHORTCUTS = [
  withDefaults({
    id: "orders-add",
    label: "Đơn hàng - Thêm mới",
    to: "/orders/add",
    icon: "ri-add-circle-line",
    description: "Tạo đơn hàng",
    keywords: ["order add", "tao don"],
    sectionTitle: "Orders",
  }),
  withDefaults({
    id: "products-add",
    label: "Sản phẩm - Thêm mới",
    to: "/products/add",
    icon: "ri-add-circle-line",
    description: "Thêm sản phẩm",
    keywords: ["product add", "them san pham"],
    sectionTitle: "Product",
  }),
  withDefaults({
    id: "blogs-add",
    label: "Bài viết - Thêm mới",
    to: "/blogs/add",
    icon: "ri-add-circle-line",
    description: "Thêm bài viết",
    keywords: ["blog add", "them bai viet"],
    sectionTitle: "Content",
  }),
  withDefaults({
    id: "users-add",
    label: "Người dùng - Thêm mới",
    to: "/users/add",
    icon: "ri-user-add-line",
    description: "Thêm admin user",
    keywords: ["user add", "them user"],
    sectionTitle: "Users",
  }),
  withDefaults({
    id: "roles-add",
    label: "Vai trò - Thêm mới",
    to: "/roles/add",
    icon: "ri-shield-user-line",
    description: "Thêm role",
    keywords: ["role add", "them role"],
    sectionTitle: "Users",
  }),
];

function normalizePath(pathValue = "") {
  const trimmed = String(pathValue || "")
    .split(/[?#]/)[0]
    .trim();
  if (!trimmed) {
    return "";
  }

  if (trimmed === "/") {
    return "/";
  }

  return `/${trimmed.replace(/^\/+|\/+$/g, "")}`;
}

function isPathMatch(currentPath, candidatePath) {
  const current = normalizePath(currentPath);
  const candidate = normalizePath(candidatePath);

  if (!current || !candidate) {
    return false;
  }

  if (candidate.includes(":")) {
    const baseCandidate = candidate.split(":")[0].replace(/\/+$/, "");
    return current.startsWith(baseCandidate);
  }

  return current === candidate || current.startsWith(`${candidate}/`);
}

export function getAdminNavItems(sections = ADMIN_NAV_SECTIONS) {
  return sections.flatMap((section) =>
    (section.items || []).map((item) => ({
      ...item,
      sectionId: section.id,
      sectionTitle: item.sectionTitle || section.title,
      sectionIcon: section.icon,
    }))
  );
}

export function resolveNavItemByPath(pathname, sections = ADMIN_NAV_SECTIONS) {
  const current = normalizePath(pathname);
  let bestMatch = null;
  let bestScore = -1;

  for (const section of sections) {
    for (const item of section.items || []) {
      const candidates = [item.to, ...(item.matchPaths || [])];

      for (const candidate of candidates) {
        if (!isPathMatch(current, candidate)) {
          continue;
        }

        const score = normalizePath(candidate).length;
        if (score > bestScore) {
          bestScore = score;
          bestMatch = {
            section,
            item,
            sidebarId: section.sidebarId,
          };
        }
      }
    }
  }

  return bestMatch;
}

export function resolveNavSectionByPath(pathname, sections = ADMIN_NAV_SECTIONS) {
  return resolveNavItemByPath(pathname, sections)?.sidebarId || "";
}

export function buildAdminSearchIndex(sections = ADMIN_NAV_SECTIONS) {
  const items = [...getAdminNavItems(sections), ...ADMIN_NAV_SEARCH_SHORTCUTS];

  const uniqueMap = new Map();

  for (const item of items) {
    const uniqueKey = `${item.label}::${item.to}`;

    if (!uniqueMap.has(uniqueKey)) {
      uniqueMap.set(uniqueKey, {
        id: item.id,
        label: item.label,
        to: item.to,
        icon: item.icon || "ri-arrow-right-up-line",
        description: item.description || "",
        sectionTitle: item.sectionTitle || "",
        keywords: Array.isArray(item.keywords) ? item.keywords : [],
      });
    }
  }

  return Array.from(uniqueMap.values());
}
