const ProfilePage = () => import("@/views/pages/profile/simple.vue");

export default [
  {
    path: "/profile",
    alias: ["/pages/profile", "/pages/profile-setting", "/pages/settings/profile"],
    name: "Profile",
    meta: { title: "Hồ sơ", authRequired: true },
    component: ProfilePage,
  },
];
