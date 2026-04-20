import { moduleDefinition } from "./shared.js";

export const SETTINGS_DATA_MODULES = [
  moduleDefinition({
    key: "frontend-settings",
    title: "Frontend Settings",
    description: "Cấu hình các page public của frontend theo API, metadata và route map.",
    icon: "ri-settings-3-line",
    basePath: "/frontend-settings",
    legacyBasePath: "/admin/data/frontend-settings",
    apiPath: "/senci/frontend-pages",
    resourcePath: "/senci/frontend-pages",
    logsApiPath: "/senci/logs",
    canCreate: false,
    canBulkUpdate: false,
    canBulkDelete: false,
    idKey: "page_key|pageKey|key|slug|id",
    statusKey: "status|is_active",
    statusOptions: ["active", "draft", "inactive"],
    canDelete: false,
    columns: [
      { key: "page_key|pageKey|key|slug|id", label: "Page Key", sortable: true },
      { key: "title|name", label: "Tiêu đề", sortable: true },
      { key: "route|path|slug", label: "Route", sortable: true },
      { key: "meta.title|meta_title|seo_title", label: "Meta Title", sortable: true },
      { key: "status|is_active", label: "Trạng thái", type: "status", sortable: true },
      { key: "updated_at|updatedAt", label: "Cập nhật", type: "datetime", sortable: true },
    ],
    formFields: [
      { key: "pageKey", label: "Page Key", type: "text", required: true },
      { key: "title", label: "Tiêu đề trang", type: "text", required: true },
      { key: "route", label: "Route", type: "text" },
      { key: "meta_title", label: "Meta title", type: "text" },
      { key: "meta_description", label: "Meta description", type: "textarea" },
      {
        key: "status",
        label: "Trạng thái",
        type: "select",
        options: [
          { value: "active", text: "Active" },
          { value: "draft", text: "Draft" },
          { value: "inactive", text: "Inactive" },
        ],
      },
      { key: "content", label: "JSON Content", type: "textarea" },
    ],
  }),
];
