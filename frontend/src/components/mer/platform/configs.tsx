"use client";

// Section configuration for the MER Platform group screens. Each entry
// maps a declared submenu to its real backend list/create/edit/action
// surface; PlatformCrudView renders the Velzon dashboard + CRUD shell.

import {
  platformJsonField,
  type PlatformField,
  type PlatformSectionConfig,
} from "./PlatformCrudView";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const slugField = (
  name: string,
  label: string,
  required = true
): PlatformField => ({
  name,
  label,
  required,
  pattern: SLUG,
  patternMessage: `${label} chỉ gồm chữ thường, số và dấu gạch ngang.`,
  placeholder: "vi-du-ma",
  col: 6,
});
const text = (
  name: string,
  label: string,
  extra: Partial<PlatformField> = {}
): PlatformField => ({ name, label, col: 6, ...extra });
const select = (
  name: string,
  label: string,
  options: [string, string][],
  extra: Partial<PlatformField> = {}
): PlatformField => ({
  name,
  label,
  type: "select",
  col: 6,
  options: options.map(([value, textLabel]) => ({ value, label: textLabel })),
  ...extra,
});
const localeField = select(
  "locale",
  "Ngôn ngữ",
  [
    ["vi", "Tiếng Việt"],
    ["en", "English"],
  ],
  { required: true }
);
const siteFields: PlatformField[] = [
  text("name", "Tên website", { required: true }),
  {
    name: "domains",
    label: "Tên miền (cách nhau bằng dấu phẩy)",
    kind: "csv",
    required: true,
    placeholder: "shop.example.vn, www.example.vn",
    validate: value =>
      value
        .split(",")
        .every(d => /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(d.trim()))
        ? null
        : "Tên miền chưa đúng định dạng.",
  },
  text("primaryDomain", "Tên miền chính", {
    placeholder: "shop.example.vn",
  }),
  localeField,
  text("timezone", "Múi giờ", { placeholder: "Asia/Ho_Chi_Minh" }),
];

// ── platform-core ────────────────────────────────────────────────────────────

export const platformCoreSections: Record<string, PlatformSectionConfig> = {
  modules: {
    moduleSlug: "platform-core",
    moduleTitle: "Lõi nền tảng",
    title: "Module nền tảng",
    listPath: "/modules",
    groupBy: "tier",
    columns: [
      { key: "name", header: "Module", kind: "strong" },
      { key: "slug", header: "Mã" },
      { key: "version", header: "Phiên bản" },
      { key: "group", header: "Nhóm" },
      { key: "tier", header: "Cấp độ", kind: "status" },
      { key: "core", header: "Lõi" },
    ],
    actions: [
      {
        label: "Bật module",
        icon: "ri-toggle-line",
        when: row => row.core !== true,
        path: () => "/enable",
        body: row => ({ modules: [row.slug] }),
        success: "Đã bật module cho tổ chức.",
      },
      {
        label: "Tắt module",
        icon: "ri-toggle-fill",
        color: "warning",
        when: row => row.core !== true,
        path: row => `/modules/${row.slug}/disable`,
        confirm: "Tắt module này? Dữ liệu của module vẫn được giữ nguyên.",
        success: "Đã tắt module.",
      },
    ],
    emptyHint: "Danh mục module của nền tảng sẽ hiển thị tại đây.",
  },
  "site-modules": {
    moduleSlug: "platform-core",
    moduleTitle: "Lõi nền tảng",
    title: "Module của tổ chức",
    listPath: "/site-modules",
    groupBy: "enabled",
    columns: [
      { key: "name", header: "Module", kind: "strong" },
      { key: "slug", header: "Mã" },
      { key: "version", header: "Phiên bản" },
      { key: "tier", header: "Cấp độ", kind: "status" },
      { key: "enabled", header: "Đang bật" },
      { key: "autoEnabled", header: "Theo phụ thuộc" },
    ],
  },
  flags: {
    moduleSlug: "platform-core",
    moduleTitle: "Lõi nền tảng",
    title: "Cờ tính năng",
    listPath: "/flags",
    groupBy: "defaultEnabled",
    columns: [
      { key: "key", header: "Khoá", kind: "strong" },
      { key: "description", header: "Mô tả" },
      { key: "defaultEnabled", header: "Mặc định bật" },
      { key: "rolloutPercent", header: "Tỷ lệ triển khai (%)" },
    ],
    rowKey: row => String(row.key),
    create: {
      label: "Thêm cờ tính năng",
      path: "/flags",
      fields: [
        slugField("key", "Khoá"),
        text("description", "Mô tả", { required: true }),
        { name: "defaultEnabled", label: "Mặc định bật", type: "checkbox", col: 6 },
        {
          name: "rolloutPercent",
          label: "Tỷ lệ triển khai (%)",
          type: "number",
          min: 0,
          max: 100,
          col: 6,
        },
      ],
      success: "Đã tạo cờ tính năng.",
    },
    edit: {
      path: row => `/flags/${row.key}`,
      method: "PUT",
      fields: [
        text("description", "Mô tả"),
        { name: "defaultEnabled", label: "Mặc định bật", type: "checkbox", col: 6 },
        {
          name: "rolloutPercent",
          label: "Tỷ lệ triển khai (%)",
          type: "number",
          min: 0,
          max: 100,
          col: 6,
        },
      ],
      success: "Đã cập nhật cờ tính năng.",
    },
  },
  history: {
    moduleSlug: "platform-core",
    moduleTitle: "Lõi nền tảng",
    title: "Lịch sử bật / tắt module",
    listPath: "/history",
    groupBy: "action",
    columns: [
      { key: "slug", header: "Module", kind: "strong" },
      { key: "action", header: "Thao tác" },
      { key: "actorId", header: "Người thực hiện" },
      { key: "at", header: "Thời gian", kind: "time" },
      { key: "createdAt", header: "Ngày ghi", kind: "time" },
    ],
  },
  lifecycle: {
    moduleSlug: "platform-core",
    moduleTitle: "Lõi nền tảng",
    title: "Vòng đời module",
    listPath: "/lifecycle",
    groupBy: "status",
    columns: [
      { key: "slug", header: "Module", kind: "strong" },
      { key: "version", header: "Phiên bản" },
      { key: "status", header: "Trạng thái", kind: "status" },
      { key: "updatedAt", header: "Cập nhật", kind: "time" },
    ],
    headerActions: [
      {
        label: "Cài đặt module",
        icon: "ri-download-line",
        path: "/lifecycle/install",
        fields: [slugField("slug", "Mã module"), text("version", "Phiên bản", { required: true, placeholder: "1.0.0" })],
        success: "Đã cài đặt module.",
      },
      {
        label: "Nâng cấp module",
        icon: "ri-arrow-up-circle-line",
        path: "/lifecycle/upgrade",
        fields: [slugField("slug", "Mã module"), text("version", "Phiên bản đích", { required: true, placeholder: "1.1.0" })],
        success: "Đã nâng cấp module.",
      },
      {
        label: "Gỡ module",
        icon: "ri-delete-bin-line",
        path: "/lifecycle/uninstall",
        fields: [slugField("slug", "Mã module")],
        success: "Đã gỡ module.",
      },
      {
        label: "Quay lui phiên bản",
        icon: "ri-history-line",
        path: "/lifecycle/rollback",
        fields: [slugField("slug", "Mã module"), text("version", "Phiên bản quay lui", { placeholder: "1.0.0" })],
        success: "Đã quay lui phiên bản module.",
      },
    ],
  },
};

// ── site-builder ─────────────────────────────────────────────────────────────

export const siteBuilderSections: Record<string, PlatformSectionConfig> = {
  sites: {
    moduleSlug: "site-builder",
    moduleTitle: "Dựng website",
    title: "Website",
    listPath: "/sites",
    columns: [
      { key: "name", header: "Website", kind: "strong" },
      { key: "code", header: "Mã" },
      { key: "primaryDomain", header: "Tên miền chính" },
      { key: "status", header: "Trạng thái", kind: "status" },
      { key: "locale", header: "Ngôn ngữ" },
      { key: "updatedAt", header: "Cập nhật", kind: "time" },
    ],
    create: {
      label: "Thêm website",
      path: "/sites",
      fields: [slugField("code", "Mã website"), ...siteFields],
      success: "Đã tạo website.",
    },
    edit: {
      path: row => `/sites/${row.id}`,
      fields: siteFields,
      success: "Đã cập nhật website.",
    },
    actions: [
      {
        label: "Xuất bản",
        icon: "ri-global-line",
        when: row => row.status !== "published",
        path: row => `/sites/${row.id}/publish`,
        success: "Đã xuất bản website.",
      },
      {
        label: "Tạm ngưng",
        icon: "ri-pause-circle-line",
        color: "warning",
        when: row => row.status === "published",
        path: row => `/sites/${row.id}/suspend`,
        confirm: "Tạm ngưng website này? Khách truy cập sẽ không xem được trang.",
        success: "Đã tạm ngưng website.",
      },
    ],
    emptyHint: "Tạo website đầu tiên hoặc cấp phát từ thư viện gói website.",
  },
};

// ── content-cms ──────────────────────────────────────────────────────────────

const entryTransitions: [string, string, string][] = [
  ["in_review", "Gửi duyệt", "draft"],
  ["published", "Xuất bản", "in_review"],
  ["draft", "Trả về bản nháp", "in_review"],
  ["archived", "Lưu trữ", "published"],
];

export const contentCmsSections: Record<string, PlatformSectionConfig> = {
  types: {
    moduleSlug: "content-cms",
    moduleTitle: "Quản trị nội dung (CMS)",
    title: "Loại nội dung",
    listPath: "/types",
    groupBy: "code",
    columns: [
      { key: "name", header: "Loại nội dung", kind: "strong" },
      { key: "code", header: "Mã" },
      { key: "fields", header: "Số trường", kind: "count" },
      { key: "createdAt", header: "Ngày tạo", kind: "time" },
    ],
    create: {
      label: "Thêm loại nội dung",
      path: "/types",
      fields: [
        slugField("code", "Mã loại nội dung"),
        text("name", "Tên loại nội dung", { required: true }),
        platformJsonField("fields", "Trường dữ liệu", {
          required: true,
          helpText:
            'Danh sách trường, ví dụ: [{"key":"tom-tat","label":"Tóm tắt","type":"text","required":true}]',
        }),
      ],
      success: "Đã tạo loại nội dung.",
    },
  },
  entries: {
    moduleSlug: "content-cms",
    moduleTitle: "Quản trị nội dung (CMS)",
    title: "Mục nội dung",
    listPath: "/entries",
    columns: [
      { key: "title", header: "Tiêu đề", kind: "strong" },
      { key: "typeCode", header: "Loại nội dung" },
      { key: "slug", header: "Đường dẫn" },
      { key: "status", header: "Trạng thái", kind: "status" },
      { key: "locale", header: "Ngôn ngữ" },
      { key: "updatedAt", header: "Cập nhật", kind: "time" },
    ],
    create: {
      label: "Thêm mục nội dung",
      path: "/entries",
      fields: [
        slugField("typeCode", "Mã loại nội dung"),
        text("title", "Tiêu đề", { required: true }),
        slugField("slug", "Đường dẫn"),
        localeField,
        platformJsonField("fields", "Nội dung theo trường", {
          helpText: "Giá trị các trường của loại nội dung đã chọn.",
        }),
      ],
      success: "Đã tạo mục nội dung ở trạng thái bản nháp.",
    },
    edit: {
      path: row => `/entries/${row.id}`,
      fields: [
        text("title", "Tiêu đề", { required: true }),
        slugField("slug", "Đường dẫn"),
        localeField,
        platformJsonField("fields", "Nội dung theo trường"),
      ],
      success: "Đã cập nhật mục nội dung.",
    },
    actions: entryTransitions.map(([to, label, from]) => ({
      label,
      icon: "ri-arrow-right-circle-line",
      when: (row: Record<string, unknown>) => row.status === from,
      path: (row: Record<string, unknown>) => `/entries/${row.id}/transition`,
      body: () => ({ to }),
      success: `Đã chuyển mục nội dung: ${label.toLowerCase()}.`,
    })),
  },
};

// ── website-packs ────────────────────────────────────────────────────────────

const provisionFields: PlatformField[] = [
  slugField("siteCode", "Mã website"),
  text("siteName", "Tên website", { required: true }),
  {
    name: "domains",
    label: "Tên miền (cách nhau bằng dấu phẩy)",
    kind: "csv",
    required: true,
    placeholder: "shop.example.vn",
  },
  text("primaryDomain", "Tên miền chính"),
  localeField,
  text("timezone", "Múi giờ", { placeholder: "Asia/Ho_Chi_Minh" }),
  { name: "withSampleData", label: "Kèm nội dung mẫu", type: "checkbox", col: 6 },
];

export const websitePacksSections: Record<string, PlatformSectionConfig> = {
  blueprints: {
    moduleSlug: "website-packs",
    moduleTitle: "Gói website",
    title: "Thư viện gói website",
    listPath: "/blueprints",
    groupBy: "code",
    columns: [
      { key: "name", header: "Gói website", kind: "strong" },
      { key: "code", header: "Mã" },
      { key: "version", header: "Phiên bản" },
      { key: "description", header: "Mô tả" },
      { key: "modules", header: "Số module", kind: "count" },
      { key: "contentTypes", header: "Loại nội dung", kind: "count" },
    ],
    actions: [
      {
        label: "Dựng website từ gói này",
        icon: "ri-magic-line",
        path: () => "/provision",
        fields: provisionFields,
        body: (row, values) => ({
          blueprintCode: row.code,
          siteCode: values.siteCode,
          siteName: values.siteName,
          domains: String(values.domains ?? "")
            .split(",")
            .map(d => d.trim())
            .filter(Boolean),
          primaryDomain: values.primaryDomain || undefined,
          locale: values.locale || undefined,
          timezone: values.timezone || undefined,
          withSampleData: values.withSampleData === true,
        }),
        success: "Đã dựng website từ gói đã chọn.",
      },
    ],
  },
  provision: {
    moduleSlug: "website-packs",
    moduleTitle: "Gói website",
    title: "Cấp phát website",
    columns: [],
    standalone: {
      intro:
        "Dựng một website hoàn chỉnh từ gói mẫu: tạo website, bật các module của gói và nạp nội dung mẫu trong một lần thao tác.",
      fields: [slugField("blueprintCode", "Mã gói website"), ...provisionFields],
      submitLabel: "Cấp phát website",
      path: "/provision",
      body: values => ({
        blueprintCode: values.blueprintCode,
        siteCode: values.siteCode,
        siteName: values.siteName,
        domains: String(values.domains ?? "")
          .split(",")
          .map(d => d.trim())
          .filter(Boolean),
        primaryDomain: values.primaryDomain || undefined,
        locale: values.locale || undefined,
        timezone: values.timezone || undefined,
        withSampleData: values.withSampleData === true,
      }),
      success: "Đã cấp phát website.",
    },
  },
};

// ── customization-engine ─────────────────────────────────────────────────────

const customFieldTypes: [string, string][] = [
  ["text", "Văn bản"],
  ["richtext", "Văn bản giàu"],
  ["number", "Số"],
  ["boolean", "Đúng / sai"],
  ["date", "Ngày"],
  ["select", "Danh sách chọn"],
  ["computed", "Tính toán"],
];

export const customizationSections: Record<string, PlatformSectionConfig> = {
  objects: {
    moduleSlug: "customization-engine",
    moduleTitle: "Động cơ tuỳ biến",
    title: "Đối tượng tuỳ biến",
    listPath: "/objects",
    groupBy: "code",
    columns: [
      { key: "name", header: "Đối tượng", kind: "strong" },
      { key: "code", header: "Mã" },
      { key: "description", header: "Mô tả" },
      { key: "fields", header: "Số trường", kind: "count" },
      { key: "createdAt", header: "Ngày tạo", kind: "time" },
    ],
    create: {
      label: "Thêm đối tượng",
      path: "/objects",
      fields: [
        slugField("code", "Mã đối tượng"),
        text("name", "Tên đối tượng", { required: true }),
        text("description", "Mô tả", { col: 12 }),
        platformJsonField("fields", "Trường dữ liệu", {
          required: true,
          helpText:
            'Ví dụ: [{"key":"ten","label":"Tên","type":"text","required":true}]',
        }),
      ],
      success: "Đã tạo đối tượng tuỳ biến.",
    },
  },
  fields: {
    moduleSlug: "customization-engine",
    moduleTitle: "Động cơ tuỳ biến",
    title: "Trường tuỳ biến",
    listPath: "/fields",
    groupBy: "objectType",
    columns: [
      { key: "label", header: "Trường", kind: "strong" },
      { key: "key", header: "Khoá" },
      { key: "objectType", header: "Đối tượng" },
      { key: "type", header: "Loại" },
      { key: "required", header: "Bắt buộc" },
    ],
    create: {
      label: "Thêm trường tuỳ biến",
      path: "/fields",
      fields: [
        slugField("objectType", "Đối tượng"),
        slugField("key", "Khoá trường"),
        text("label", "Nhãn hiển thị", { required: true }),
        select("type", "Loại trường", customFieldTypes, { required: true }),
        { name: "required", label: "Bắt buộc nhập", type: "checkbox", col: 6 },
        {
          name: "options",
          label: "Lựa chọn (cho loại danh sách, cách nhau bằng dấu phẩy)",
          kind: "csv",
        },
        text("formula", "Công thức (cho trường tính toán)", { col: 12 }),
      ],
      success: "Đã thêm trường tuỳ biến.",
    },
    remove: {
      path: row => `/fields/${row.id}`,
      label: row => `trường ${String(row.label ?? row.key)}`,
      success: "Đã xóa trường tuỳ biến.",
    },
  },
  rules: {
    moduleSlug: "customization-engine",
    moduleTitle: "Động cơ tuỳ biến",
    title: "Quy tắc tuỳ biến",
    listPath: "/rules",
    groupBy: "trigger",
    columns: [
      { key: "name", header: "Quy tắc", kind: "strong" },
      { key: "objectCode", header: "Đối tượng" },
      { key: "trigger", header: "Thời điểm chạy" },
      { key: "enabled", header: "Đang bật" },
    ],
    create: {
      label: "Thêm quy tắc",
      path: "/rules",
      fields: [
        slugField("objectCode", "Mã đối tượng"),
        text("name", "Tên quy tắc", { required: true }),
        select(
          "trigger",
          "Thời điểm chạy",
          [
            ["beforeCreate", "Trước khi tạo"],
            ["afterCreate", "Sau khi tạo"],
            ["beforeUpdate", "Trước khi cập nhật"],
            ["afterUpdate", "Sau khi cập nhật"],
          ],
          { required: true }
        ),
        { name: "enabled", label: "Bật quy tắc", type: "checkbox", col: 6 },
        platformJsonField("conditions", "Điều kiện", { required: true }),
        platformJsonField("actions", "Hành động", { required: true }),
      ],
      success: "Đã tạo quy tắc tuỳ biến.",
    },
    remove: {
      path: row => `/rules/${row.id}`,
      label: row => `quy tắc ${String(row.name)}`,
      success: "Đã xóa quy tắc.",
    },
  },
  versions: {
    moduleSlug: "customization-engine",
    moduleTitle: "Động cơ tuỳ biến",
    title: "Phiên bản cấu hình",
    listPath: "/versions",
    groupBy: "action",
    columns: [
      { key: "version", header: "Phiên bản", kind: "strong" },
      { key: "action", header: "Thay đổi" },
      { key: "summary", header: "Tóm tắt" },
      { key: "at", header: "Thời gian", kind: "time" },
    ],
    headerActions: [
      {
        label: "Quay lui phiên bản",
        icon: "ri-history-line",
        path: "/rollback",
        fields: [
          {
            name: "version",
            label: "Phiên bản đích",
            type: "number",
            min: 1,
            required: true,
            col: 6,
          },
        ],
        success: "Đã quay lui cấu hình tuỳ biến.",
      },
    ],
  },
};

// ── headless-api ─────────────────────────────────────────────────────────────

export const headlessApiSections: Record<string, PlatformSectionConfig> = {
  keys: {
    moduleSlug: "headless-api",
    moduleTitle: "Kết nối website",
    title: "Khoá truy cập website",
    listPath: "/keys",
    groupBy: "environment",
    columns: [
      { key: "name", header: "Tên khoá", kind: "strong" },
      { key: "prefix", header: "Tiền tố" },
      { key: "environment", header: "Môi trường" },
      { key: "scopes", header: "Phạm vi quyền" },
      { key: "rateLimitPerMinute", header: "Giới hạn / phút" },
      { key: "lastUsedAt", header: "Dùng gần nhất", kind: "time" },
      { key: "revokedAt", header: "Thu hồi lúc", kind: "time" },
    ],
    create: {
      label: "Tạo khoá truy cập",
      path: "/keys",
      fields: [
        text("siteId", "Mã website", {
          required: true,
          helpText: "Mã website trong mục Dựng website.",
        }),
        text("name", "Tên khoá", { required: true, placeholder: "Trang chủ khách hàng" }),
        select(
          "environment",
          "Môi trường",
          [
            ["live", "Chính thức"],
            ["test", "Thử nghiệm"],
          ],
          { required: true }
        ),
        {
          name: "scopes",
          label: "Phạm vi quyền (cách nhau bằng dấu phẩy)",
          kind: "csv",
          required: true,
          placeholder: "content:read, site:read",
          validate: value =>
            value
              .split(",")
              .every(s => ["content:read", "site:read"].includes(s.trim()))
              ? null
              : "Phạm vi quyền chỉ gồm content:read và site:read.",
        },
        {
          name: "rateLimitPerMinute",
          label: "Giới hạn lượt gọi / phút",
          type: "number",
          min: 1,
          max: 10000,
          col: 6,
        },
      ],
      secretOf: result => {
        const record = result as { rawKey?: string; key?: unknown } | null;
        return typeof record?.rawKey === "string" ? record.rawKey : null;
      },
      success: "Đã tạo khoá truy cập website.",
    },
    actions: [
      {
        label: "Thu hồi khoá",
        icon: "ri-key-line",
        color: "danger",
        when: row => !row.revokedAt,
        path: row => `/keys/${row.id}/revoke`,
        confirm: "Thu hồi khoá này? Website đang dùng khoá sẽ mất quyền truy cập ngay.",
        success: "Đã thu hồi khoá truy cập.",
      },
    ],
    emptyHint: "Tạo khoá để website của khách đọc nội dung đã xuất bản.",
  },
};

// ── extension-sdk ────────────────────────────────────────────────────────────

export const extensionSdkSections: Record<string, PlatformSectionConfig> = {
  plugins: {
    moduleSlug: "extension-sdk",
    moduleTitle: "Mở rộng hệ thống",
    title: "Plugin",
    listPath: "/plugins",
    groupBy: "code",
    columns: [
      { key: "name", header: "Plugin", kind: "strong" },
      { key: "code", header: "Mã" },
      { key: "version", header: "Phiên bản" },
      { key: "apiVersion", header: "Tương thích" },
      { key: "description", header: "Mô tả" },
    ],
    create: {
      label: "Đăng ký plugin",
      path: "/plugins",
      fields: [
        slugField("code", "Mã plugin"),
        text("name", "Tên plugin", { required: true }),
        text("version", "Phiên bản", { required: true, placeholder: "1.0.0" }),
        text("apiVersion", "Phiên bản tương thích", {
          required: true,
          placeholder: "1.0",
        }),
        text("description", "Mô tả", { col: 12 }),
        {
          name: "hooks",
          label: "Điểm mở rộng sử dụng (cách nhau bằng dấu phẩy)",
          kind: "csv",
        },
      ],
      success: "Đã đăng ký plugin.",
    },
    actions: [
      {
        label: "Cài đặt",
        icon: "ri-download-line",
        path: row => `/plugins/${row.code}/install`,
        success: "Đã cài đặt plugin cho tổ chức.",
      },
      {
        label: "Bật plugin",
        icon: "ri-toggle-line",
        path: row => `/plugins/${row.code}/enable`,
        success: "Đã bật plugin.",
      },
      {
        label: "Tắt plugin",
        icon: "ri-toggle-fill",
        color: "warning",
        path: row => `/plugins/${row.code}/disable`,
        success: "Đã tắt plugin.",
      },
      {
        label: "Gỡ cài đặt",
        icon: "ri-delete-bin-line",
        color: "danger",
        path: row => `/plugins/${row.code}/uninstall`,
        confirm: "Gỡ plugin khỏi tổ chức? Đăng ký plugin vẫn được giữ để cài lại.",
        success: "Đã gỡ cài đặt plugin.",
      },
    ],
  },
  installed: {
    moduleSlug: "extension-sdk",
    moduleTitle: "Mở rộng hệ thống",
    title: "Plugin đã cài đặt",
    listPath: "/installed",
    groupBy: "install.status",
    columns: [
      { key: "plugin.name", header: "Plugin", kind: "strong" },
      { key: "plugin.code", header: "Mã" },
      { key: "plugin.version", header: "Phiên bản" },
      { key: "install.status", header: "Trạng thái", kind: "status" },
      { key: "install.installedAt", header: "Ngày cài", kind: "time" },
    ],
    rowKey: row =>
      String((row.plugin as Record<string, unknown> | undefined)?.code ?? JSON.stringify(row)),
  },
  hooks: {
    moduleSlug: "extension-sdk",
    moduleTitle: "Mở rộng hệ thống",
    title: "Điểm mở rộng",
    listPath: "/hooks",
    groupBy: "blockable",
    columns: [
      { key: "name", header: "Điểm mở rộng", kind: "strong" },
      { key: "description", header: "Mô tả" },
      { key: "blockable", header: "Chặn được thao tác" },
    ],
    rowKey: row => String(row.name),
  },
  policy: {
    moduleSlug: "extension-sdk",
    moduleTitle: "Mở rộng hệ thống",
    title: "Chính sách phiên bản",
    listPath: "/policy",
    groupBy: "currentVersion",
    columns: [
      { key: "currentVersion", header: "Phiên bản hiện tại", kind: "strong" },
      { key: "supportedVersions", header: "Phiên bản hỗ trợ" },
      { key: "minExtensionApiVersion", header: "Phiên bản tối thiểu" },
    ],
  },
  "admin-extensions": {
    moduleSlug: "extension-sdk",
    moduleTitle: "Mở rộng hệ thống",
    title: "Mở rộng giao diện quản trị",
    listPath: "/admin-extensions",
    groupBy: "type",
    columns: [
      { key: "label", header: "Mục mở rộng", kind: "strong" },
      { key: "type", header: "Loại" },
      { key: "pluginCode", header: "Plugin" },
      { key: "path", header: "Đường dẫn" },
    ],
  },
};

// ── site-operations ──────────────────────────────────────────────────────────

export const siteOperationsSections: Record<string, PlatformSectionConfig> = {
  operations: {
    moduleSlug: "site-operations",
    moduleTitle: "Vận hành website",
    title: "Website đang vận hành",
    listPath: "/operations",
    columns: [
      { key: "siteCode", header: "Website", kind: "strong" },
      { key: "customerName", header: "Khách hàng" },
      { key: "blueprintCode", header: "Gói website" },
      { key: "status", header: "Trạng thái", kind: "status" },
      { key: "updatedAt", header: "Cập nhật", kind: "time" },
    ],
    actions: [
      {
        label: "Đưa vào hoạt động",
        icon: "ri-rocket-line",
        when: row => row.status === "handover" || row.status === "provisioning",
        path: row => `/operations/${row.id}/go-live`,
        success: "Website đã vào hoạt động chính thức.",
      },
      {
        label: "Tạm ngưng",
        icon: "ri-pause-circle-line",
        color: "warning",
        when: row => row.status === "live",
        path: row => `/operations/${row.id}/suspend`,
        confirm: "Tạm ngưng website của khách này?",
        success: "Đã tạm ngưng website.",
      },
      {
        label: "Khôi phục hoạt động",
        icon: "ri-play-circle-line",
        when: row => row.status === "suspended",
        path: row => `/operations/${row.id}/resume`,
        success: "Website đã hoạt động trở lại.",
      },
    ],
    emptyHint: "Cấp phát website cho khách để bắt đầu theo dõi vận hành tại đây.",
  },
  "upgrade-waves": {
    moduleSlug: "site-operations",
    moduleTitle: "Vận hành website",
    title: "Đợt nâng cấp",
    listPath: "/upgrade-waves",
    columns: [
      { key: "name", header: "Đợt nâng cấp", kind: "strong" },
      { key: "targetVersion", header: "Phiên bản đích" },
      { key: "status", header: "Trạng thái", kind: "status" },
      { key: "sites", header: "Số website", kind: "count" },
      { key: "createdAt", header: "Ngày tạo", kind: "time" },
    ],
    create: {
      label: "Tạo đợt nâng cấp",
      path: "/upgrade-waves",
      fields: [
        text("name", "Tên đợt nâng cấp", { required: true }),
        text("targetVersion", "Phiên bản đích", {
          required: true,
          placeholder: "1.1.0",
          pattern: /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/,
          patternMessage: "Phiên bản theo dạng 1.1.0.",
        }),
        {
          name: "siteIds",
          label: "Mã website (cách nhau bằng dấu phẩy)",
          kind: "csv",
          required: true,
        },
      ],
      success: "Đã tạo đợt nâng cấp.",
    },
    actions: [
      {
        label: "Chạy nâng cấp",
        icon: "ri-arrow-up-circle-line",
        when: row => row.status === "planned",
        path: row => `/upgrade-waves/${row.id}/run`,
        confirm:
          "Chạy nâng cấp cho toàn bộ website trong đợt? Tuỳ biến của khách được chụp lại và kiểm tra sau nâng cấp.",
        success: "Đã chạy đợt nâng cấp.",
      },
    ],
  },
  provision: {
    moduleSlug: "site-operations",
    moduleTitle: "Vận hành website",
    title: "Cấp phát website cho khách",
    columns: [],
    standalone: {
      intro:
        "Dựng website từ gói mẫu và mở hồ sơ vận hành kèm danh sách bàn giao cho khách hàng.",
      fields: [
        slugField("blueprintCode", "Mã gói website"),
        ...provisionFields,
        text("customerName", "Tên khách hàng"),
        {
          name: "contactEmail",
          label: "Email liên hệ",
          type: "email",
          col: 6,
        },
      ],
      submitLabel: "Cấp phát cho khách",
      path: "/provision",
      body: values => ({
        blueprintCode: values.blueprintCode,
        siteCode: values.siteCode,
        siteName: values.siteName,
        domains: String(values.domains ?? "")
          .split(",")
          .map(d => d.trim())
          .filter(Boolean),
        primaryDomain: values.primaryDomain || undefined,
        locale: values.locale || undefined,
        timezone: values.timezone || undefined,
        withSampleData: values.withSampleData === true,
        customerName: values.customerName || undefined,
        contactEmail: values.contactEmail || undefined,
      }),
      success: "Đã cấp phát website và mở hồ sơ vận hành.",
    },
  },
};

// ── media-publishing ─────────────────────────────────────────────────────────

export const mediaPublishingSections: Record<string, PlatformSectionConfig> = {
  homepage: {
    moduleSlug: "media-publishing",
    moduleTitle: "Xuất bản tin tức",
    title: "Trang chủ tin tức",
    listPath: "/homepage",
    groupBy: "slot",
    columns: [
      { key: "slot", header: "Vị trí", kind: "strong" },
      { key: "items", header: "Số bài", kind: "count" },
      { key: "updatedAt", header: "Cập nhật", kind: "time" },
    ],
    rowKey: row => String(row.slot),
    actions: [
      {
        label: "Thêm bài vào vị trí",
        icon: "ri-add-line",
        path: row => `/homepage/slots/${row.slot}/items`,
        fields: [text("articleRef", "Mã bài viết", { required: true, col: 12 })],
        success: "Đã thêm bài viết vào trang chủ.",
      },
    ],
  },
  categories: {
    moduleSlug: "media-publishing",
    moduleTitle: "Xuất bản tin tức",
    title: "Chuyên mục tin tức",
    listPath: "/categories",
    groupBy: "active",
    columns: [
      { key: "name", header: "Chuyên mục", kind: "strong" },
      { key: "code", header: "Mã" },
      { key: "parentCode", header: "Chuyên mục cha" },
      { key: "order", header: "Thứ tự" },
      { key: "active", header: "Đang hoạt động" },
    ],
    create: {
      label: "Thêm chuyên mục",
      path: "/categories",
      fields: [
        slugField("code", "Mã chuyên mục"),
        text("name", "Tên chuyên mục", { required: true }),
        slugField("parentCode", "Mã chuyên mục cha", false),
        { name: "order", label: "Thứ tự hiển thị", type: "number", min: 0, col: 6 },
        { name: "active", label: "Đang hoạt động", type: "checkbox", col: 6 },
      ],
      success: "Đã tạo chuyên mục tin tức.",
    },
    edit: {
      path: row => `/categories/${row.code}`,
      fields: [
        text("name", "Tên chuyên mục", { required: true }),
        slugField("parentCode", "Mã chuyên mục cha", false),
        { name: "order", label: "Thứ tự hiển thị", type: "number", min: 0, col: 6 },
        { name: "active", label: "Đang hoạt động", type: "checkbox", col: 6 },
      ],
      success: "Đã cập nhật chuyên mục.",
    },
  },
  breaking: {
    moduleSlug: "media-publishing",
    moduleTitle: "Xuất bản tin tức",
    title: "Tin nóng",
    listPath: "/breaking",
    groupBy: "priority",
    columns: [
      { key: "articleRef", header: "Bài viết", kind: "strong" },
      { key: "priority", header: "Ưu tiên" },
      { key: "expiresAt", header: "Hết hiệu lực", kind: "time" },
      { key: "createdAt", header: "Ngày gắn", kind: "time" },
    ],
    rowKey: row => String(row.articleRef),
    create: {
      label: "Gắn tin nóng",
      path: "/breaking",
      fields: [
        text("articleRef", "Mã bài viết", { required: true }),
        {
          name: "priority",
          label: "Ưu tiên",
          type: "number",
          min: 1,
          max: 10,
          col: 6,
        },
        {
          name: "ttlMinutes",
          label: "Thời gian hiển thị (phút)",
          type: "number",
          min: 1,
          col: 6,
        },
      ],
      success: "Đã gắn tin nóng.",
    },
    remove: {
      path: row => `/breaking/${row.articleRef}`,
      label: row => `tin nóng ${String(row.articleRef)}`,
      success: "Đã gỡ tin nóng.",
    },
  },
  assignments: {
    moduleSlug: "media-publishing",
    moduleTitle: "Xuất bản tin tức",
    title: "Phân công tòa soạn",
    listPath: "/assignments",
    columns: [
      { key: "articleRef", header: "Bài viết", kind: "strong" },
      { key: "authorId", header: "Tác giả" },
      { key: "editorId", header: "Biên tập viên" },
      { key: "status", header: "Trạng thái", kind: "status" },
      { key: "dueAt", header: "Hạn nộp", kind: "time" },
    ],
    create: {
      label: "Phân công bài viết",
      path: "/assignments",
      fields: [
        text("articleRef", "Mã bài viết", { required: true }),
        text("authorId", "Mã tác giả", { required: true }),
        text("editorId", "Mã biên tập viên"),
        { name: "dueAt", label: "Hạn nộp", type: "date", col: 6 },
        { name: "scheduledAt", label: "Hẹn giờ xuất bản", type: "date", col: 6 },
      ],
      success: "Đã phân công bài viết.",
    },
    headerActions: [
      {
        label: "Xuất bản bài đến hẹn",
        icon: "ri-time-line",
        path: "/assignments/publish-due",
        fields: [],
        success: "Đã xuất bản các bài đến hẹn.",
      },
    ],
    actions: [
      ["writing", "Bắt đầu viết"],
      ["editing", "Chuyển biên tập"],
      ["approved", "Duyệt bài"],
      ["scheduled", "Hẹn giờ xuất bản"],
      ["published", "Xuất bản ngay"],
    ].map(([to, label]) => ({
      label,
      icon: "ri-arrow-right-circle-line",
      path: (row: Record<string, unknown>) =>
        `/assignments/${row.id}/transition`,
      body: () => ({ to }),
      success: `Đã cập nhật phân công: ${label.toLowerCase()}.`,
    })),
  },
};

// ── real-estate ──────────────────────────────────────────────────────────────

export const realEstateSections: Record<string, PlatformSectionConfig> = {
  listings: {
    moduleSlug: "real-estate",
    moduleTitle: "Bất động sản",
    title: "Tin đăng bất động sản",
    listPath: "/listings",
    columns: [
      { key: "propertyCode", header: "Bất động sản", kind: "strong" },
      { key: "kind", header: "Hình thức" },
      { key: "priceVnd", header: "Giá", kind: "money" },
      { key: "status", header: "Trạng thái", kind: "status" },
      { key: "expiresAt", header: "Hết hạn", kind: "time" },
    ],
    create: {
      label: "Đăng tin",
      path: "/listings",
      fields: [
        slugField("propertyCode", "Mã bất động sản"),
        select(
          "kind",
          "Hình thức",
          [
            ["ban", "Bán"],
            ["cho-thue", "Cho thuê"],
          ],
          { required: true }
        ),
        {
          name: "priceVnd",
          label: "Giá (VNĐ)",
          type: "number",
          min: 0,
          required: true,
          col: 6,
        },
        { name: "expiresAt", label: "Ngày hết hạn", type: "date", col: 6 },
      ],
      success: "Đã tạo tin đăng bất động sản.",
    },
    actions: [
      {
        label: "Gửi duyệt",
        icon: "ri-send-plane-line",
        when: row => row.status === "draft" || row.status === "rejected",
        path: row => `/listings/${row.id}/submit`,
        success: "Đã gửi tin đăng đi duyệt.",
      },
      {
        label: "Duyệt tin",
        icon: "ri-check-line",
        when: row => row.status === "pending",
        path: row => `/listings/${row.id}/approve`,
        success: "Đã duyệt tin đăng.",
      },
      {
        label: "Từ chối",
        icon: "ri-close-line",
        color: "danger",
        when: row => row.status === "pending",
        path: row => `/listings/${row.id}/reject`,
        fields: [
          text("rejectReason", "Lý do từ chối", { required: true, col: 12 }),
        ],
        success: "Đã từ chối tin đăng.",
      },
      {
        label: "Ẩn tin",
        icon: "ri-eye-off-line",
        color: "warning",
        when: row => row.status === "approved",
        path: row => `/listings/${row.id}/hide`,
        success: "Đã ẩn tin đăng.",
      },
      {
        label: "Hiện lại",
        icon: "ri-eye-line",
        when: row => row.status === "hidden",
        path: row => `/listings/${row.id}/unhide`,
        success: "Tin đăng đã hiển thị trở lại.",
      },
      {
        label: "Gia hạn",
        icon: "ri-calendar-line",
        path: row => `/listings/${row.id}/renew`,
        fields: [
          {
            name: "days",
            label: "Số ngày gia hạn",
            type: "number",
            min: 1,
            required: true,
            col: 12,
          },
        ],
        success: "Đã gia hạn tin đăng.",
      },
      {
        label: "Đẩy tin nổi bật",
        icon: "ri-star-line",
        path: row => `/listings/${row.id}/featured`,
        fields: [
          {
            name: "days",
            label: "Số ngày nổi bật",
            type: "number",
            min: 1,
            required: true,
            col: 12,
          },
        ],
        success: "Đã đẩy tin nổi bật.",
      },
    ],
  },
  properties: {
    moduleSlug: "real-estate",
    moduleTitle: "Bất động sản",
    title: "Bất động sản",
    listPath: "/properties",
    groupBy: "type",
    columns: [
      { key: "title", header: "Bất động sản", kind: "strong" },
      { key: "code", header: "Mã" },
      { key: "type", header: "Loại hình" },
      { key: "province", header: "Tỉnh / thành" },
      { key: "areaM2", header: "Diện tích (m²)" },
      { key: "priceVnd", header: "Giá", kind: "money" },
    ],
    create: {
      label: "Thêm bất động sản",
      path: "/properties",
      fields: [
        slugField("code", "Mã bất động sản"),
        text("title", "Tiêu đề", { required: true }),
        select(
          "type",
          "Loại hình",
          [
            ["can-ho", "Căn hộ"],
            ["nha-pho", "Nhà phố"],
            ["dat-nen", "Đất nền"],
            ["biet-thu", "Biệt thự"],
            ["van-phong", "Văn phòng"],
            ["mat-bang", "Mặt bằng"],
          ],
          { required: true }
        ),
        slugField("projectCode", "Mã dự án", false),
        text("province", "Tỉnh / thành", { required: true }),
        text("district", "Quận / huyện"),
        text("address", "Địa chỉ", { col: 12 }),
        { name: "areaM2", label: "Diện tích (m²)", type: "number", min: 0, col: 6 },
        { name: "bedrooms", label: "Phòng ngủ", type: "number", min: 0, col: 6 },
        { name: "bathrooms", label: "Phòng tắm", type: "number", min: 0, col: 6 },
        select("legalStatus", "Pháp lý", [
          ["so-do", "Sổ đỏ"],
          ["so-hong", "Sổ hồng"],
          ["hop-dong", "Hợp đồng"],
          ["dang-cho-so", "Đang chờ sổ"],
          ["khac", "Khác"],
        ]),
        {
          name: "priceVnd",
          label: "Giá (VNĐ)",
          type: "number",
          min: 0,
          col: 6,
        },
      ],
      success: "Đã thêm bất động sản.",
    },
  },
  projects: {
    moduleSlug: "real-estate",
    moduleTitle: "Bất động sản",
    title: "Dự án bất động sản",
    listPath: "/projects",
    columns: [
      { key: "name", header: "Dự án", kind: "strong" },
      { key: "code", header: "Mã" },
      { key: "developer", header: "Chủ đầu tư" },
      { key: "province", header: "Tỉnh / thành" },
      { key: "status", header: "Trạng thái", kind: "status" },
    ],
    create: {
      label: "Thêm dự án",
      path: "/projects",
      fields: [
        slugField("code", "Mã dự án"),
        text("name", "Tên dự án", { required: true }),
        text("developer", "Chủ đầu tư"),
        text("province", "Tỉnh / thành"),
        text("district", "Quận / huyện"),
        select("status", "Trạng thái", [
          ["sap-mo-ban", "Sắp mở bán"],
          ["dang-mo-ban", "Đang mở bán"],
          ["dang-xay-dung", "Đang xây dựng"],
          ["da-ban-giao", "Đã bàn giao"],
          ["tam-dung", "Tạm dừng"],
        ]),
      ],
      success: "Đã thêm dự án bất động sản.",
    },
  },
  leads: {
    moduleSlug: "real-estate",
    moduleTitle: "Bất động sản",
    title: "Khách quan tâm",
    listPath: "/leads",
    columns: [
      { key: "name", header: "Khách hàng", kind: "strong" },
      { key: "phone", header: "Số điện thoại" },
      { key: "propertyCode", header: "Bất động sản" },
      { key: "status", header: "Trạng thái", kind: "status" },
      { key: "createdAt", header: "Ngày ghi nhận", kind: "time" },
    ],
    create: {
      label: "Ghi nhận khách quan tâm",
      path: "/leads",
      fields: [
        text("name", "Tên khách hàng", { required: true }),
        {
          name: "phone",
          label: "Số điện thoại",
          type: "tel",
          required: true,
          col: 6,
          pattern: /^[0-9+\s]{9,15}$/,
          patternMessage: "Số điện thoại chỉ gồm chữ số.",
        },
        { name: "email", label: "Email", type: "email", col: 6 },
        slugField("propertyCode", "Mã bất động sản", false),
        text("listingId", "Mã tin đăng"),
        text("message", "Nội dung quan tâm", { type: "textarea", col: 12 }),
      ],
      success: "Đã ghi nhận khách quan tâm.",
    },
    actions: [
      ["contacted", "Đã liên hệ"],
      ["viewing", "Hẹn xem nhà"],
      ["negotiating", "Đang thương lượng"],
      ["closed", "Đã chốt"],
      ["lost", "Không thành công"],
    ].map(([to, label]) => ({
      label,
      icon: "ri-arrow-right-circle-line",
      path: (row: Record<string, unknown>) => `/leads/${row.id}/transition`,
      body: () => ({ to }),
      success: `Đã cập nhật khách quan tâm: ${label.toLowerCase()}.`,
    })),
  },
};

// ── classifieds ──────────────────────────────────────────────────────────────

export const classifiedsSections: Record<string, PlatformSectionConfig> = {
  listings: {
    moduleSlug: "classifieds",
    moduleTitle: "Đăng tin rao vặt",
    title: "Tin đăng rao vặt",
    listPath: "/listings",
    columns: [
      { key: "title", header: "Tin đăng", kind: "strong" },
      { key: "categoryCode", header: "Danh mục" },
      { key: "province", header: "Tỉnh / thành" },
      { key: "priceVnd", header: "Giá", kind: "money" },
      { key: "status", header: "Trạng thái", kind: "status" },
      { key: "createdAt", header: "Ngày đăng", kind: "time" },
    ],
    create: {
      label: "Đăng tin",
      path: "/listings",
      fields: [
        slugField("categoryCode", "Mã danh mục"),
        text("title", "Tiêu đề tin", { required: true }),
        text("description", "Mô tả", { type: "textarea", col: 12 }),
        {
          name: "priceVnd",
          label: "Giá (VNĐ)",
          type: "number",
          min: 0,
          col: 6,
        },
        text("province", "Tỉnh / thành"),
        text("posterId", "Mã người đăng", { required: true }),
        {
          name: "posterPhone",
          label: "Số điện thoại người đăng",
          type: "tel",
          col: 6,
          pattern: /^[0-9+\s]{9,15}$/,
          patternMessage: "Số điện thoại chỉ gồm chữ số.",
        },
        {
          name: "images",
          label: "Ảnh (đường dẫn, cách nhau bằng dấu phẩy)",
          kind: "csv",
        },
      ],
      success: "Đã đăng tin rao vặt, chờ duyệt.",
    },
    actions: [
      {
        label: "Duyệt tin",
        icon: "ri-check-line",
        when: row => row.status === "pending",
        path: row => `/listings/${row.id}/approve`,
        success: "Đã duyệt tin đăng.",
      },
      {
        label: "Từ chối",
        icon: "ri-close-line",
        color: "danger",
        when: row => row.status === "pending",
        path: row => `/listings/${row.id}/reject`,
        success: "Đã từ chối tin đăng.",
      },
      {
        label: "Gia hạn",
        icon: "ri-calendar-line",
        path: row => `/listings/${row.id}/renew`,
        success: "Đã gia hạn tin đăng.",
      },
      {
        label: "Làm mới tin",
        icon: "ri-refresh-line",
        when: row => row.status === "approved",
        path: row => `/listings/${row.id}/refresh`,
        success: "Đã làm mới tin đăng.",
      },
      {
        label: "Ẩn tin",
        icon: "ri-eye-off-line",
        color: "warning",
        when: row => row.status === "approved",
        path: row => `/listings/${row.id}/hide`,
        success: "Đã ẩn tin đăng.",
      },
      {
        label: "Hiện lại",
        icon: "ri-eye-line",
        when: row => row.status === "hidden",
        path: row => `/listings/${row.id}/show`,
        success: "Tin đăng đã hiển thị trở lại.",
      },
    ],
  },
  categories: {
    moduleSlug: "classifieds",
    moduleTitle: "Đăng tin rao vặt",
    title: "Danh mục rao vặt",
    listPath: "/categories",
    groupBy: "parentCode",
    columns: [
      { key: "name", header: "Danh mục", kind: "strong" },
      { key: "code", header: "Mã" },
      { key: "parentCode", header: "Danh mục cha" },
      { key: "attributes", header: "Thuộc tính riêng", kind: "count" },
    ],
    create: {
      label: "Thêm danh mục",
      path: "/categories",
      fields: [
        slugField("code", "Mã danh mục"),
        text("name", "Tên danh mục", { required: true }),
        slugField("parentCode", "Mã danh mục cha", false),
        platformJsonField("attributes", "Thuộc tính riêng của danh mục", {
          helpText:
            'Ví dụ: [{"key":"hang","label":"Hãng","type":"text","required":true}]',
        }),
      ],
      success: "Đã tạo danh mục rao vặt.",
    },
  },
  reports: {
    moduleSlug: "classifieds",
    moduleTitle: "Đăng tin rao vặt",
    title: "Báo cáo vi phạm",
    listPath: "/reports",
    columns: [
      { key: "listingId", header: "Tin đăng", kind: "strong" },
      { key: "reason", header: "Lý do" },
      { key: "status", header: "Trạng thái", kind: "status" },
      { key: "createdAt", header: "Ngày báo cáo", kind: "time" },
    ],
    create: {
      label: "Ghi nhận báo cáo",
      path: "/reports",
      fields: [
        text("listingId", "Mã tin đăng", { required: true }),
        text("reporterId", "Mã người báo cáo"),
        text("reason", "Lý do báo cáo", { required: true, type: "textarea", col: 12 }),
      ],
      success: "Đã ghi nhận báo cáo vi phạm.",
    },
    actions: [
      {
        label: "Đã xử lý",
        icon: "ri-check-line",
        when: row => row.status === "open",
        path: row => `/reports/${row.id}/resolve`,
        success: "Đã xử lý báo cáo vi phạm.",
      },
    ],
  },
  posters: {
    moduleSlug: "classifieds",
    moduleTitle: "Đăng tin rao vặt",
    title: "Người đăng tin",
    columns: [],
    standalone: {
      intro:
        "Khoá người đăng vi phạm để họ không đăng thêm tin, hoặc mở khoá khi đã xử lý xong.",
      fields: [text("posterId", "Mã người đăng", { required: true, col: 12 })],
      submitLabel: "Khoá người đăng",
      path: values => `/posters/${values.posterId}/block`,
      body: () => ({}),
      success: "Đã khoá người đăng tin.",
      secondary: {
        submitLabel: "Mở khoá người đăng",
        path: values => `/posters/${values.posterId}/unblock`,
        success: "Đã mở khoá người đăng tin.",
      },
    },
  },
};
