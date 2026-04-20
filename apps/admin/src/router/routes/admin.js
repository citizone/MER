const AdminSettingsPage = () => import("@/views/admin/settings/AdminSettingsPage.vue");

export default [
  {
    path: "/admin/dashboard",
    name: "AdminDashboard",
    meta: { title: "Dashboard Admin", authRequired: true },
    component: () => import("@/views/dashboard/admin/AdminDashboardPage.vue"),
  },
  {
    path: "/admin/settings",
    name: "Admin Settings",
    meta: { title: "Cài đặt", authRequired: true },
    component: AdminSettingsPage,
  },
];
