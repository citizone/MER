export default [
  {
    path: "/affiliate-tree",
    alias: ["/admin/data/affiliate-tree"],
    name: "affiliate-tree",
    meta: { authRequired: true, title: "Affiliate Tree" },
    component: () => import("@/views/affiliate/AffiliateTreePage.vue"),
  },
  {
    path: "/admin/senci",
    redirect: "/admin/senci/system-access",
  },
  {
    path: "/admin/senci/system-access",
    name: "senci-system-access",
    meta: { authRequired: true, title: "Senci - System Access" },
    component: () => import("@/views/senci/SystemAccess.vue"),
  },
];
