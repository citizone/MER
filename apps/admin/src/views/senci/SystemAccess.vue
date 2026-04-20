<script setup>
  import { MainLayout as Layout } from "@senci/ui-admin-main";
  import { PageHeader } from "@senci/ui-admin-main";
  import { computed } from "vue";
  import { getAdminDataModules } from "@/constants/admin-data.modules.js";

  const title = "Tổng quan";
  const items = [
    { text: "Admin", href: "/admin/dashboard" },
    { text: "Senci Plugin", href: "/admin/senci/dashboard" },
    { text: "Tổng quan", active: true },
  ];

  const coreAccessModules = [
    {
      title: "Người dùng",
      description: "Quản lý tài khoản người dùng quản trị hệ thống.",
      to: "/users",
      icon: "ri-user-3-line",
    },
    {
      title: "Vai trò",
      description: "Quản lý vai trò và cấu hình nhóm quyền.",
      to: "/roles",
      icon: "ri-shield-user-line",
    },
    {
      title: "Quyền hạn",
      description: "Quản lý danh sách quyền truy cập chi tiết.",
      to: "/permissions",
      icon: "ri-key-2-line",
    },
    {
      title: "Nhật ký hệ thống",
      description: "Theo dõi lịch sử thao tác và thay đổi hệ thống.",
      to: "/audit-logs",
      icon: "ri-file-list-3-line",
    },
  ];

  const dataModules = computed(() =>
    getAdminDataModules()
      .map((moduleItem) => ({
        title: moduleItem.title,
        description: moduleItem.description || "Quản trị dữ liệu module.",
        to: moduleItem.basePath,
        icon: moduleItem.icon || "ri-database-2-line",
      }))
      .sort((left, right) => left.title.localeCompare(right.title, "vi"))
  );

  const accessModules = computed(() => [...coreAccessModules, ...dataModules.value]);
</script>

<template>
  <Layout>
    <PageHeader :title="title" :items="items" />

    <BRow class="g-3">
      <BCol cols="12">
        <BAlert variant="info" show class="mb-0">
          Hub này gom toàn bộ module điều khiển của Senci Core trên admin-main. Tổng cộng {{ accessModules.length }}
          điểm truy cập.
        </BAlert>
      </BCol>

      <BCol v-for="module in accessModules" :key="module.to" cols="12" md="6" xl="3">
        <BCard no-body class="h-100">
          <BCardBody class="d-flex flex-column gap-2">
            <div class="d-flex align-items-center gap-2">
              <i :class="[module.icon, 'fs-4 text-primary']"></i>
              <h5 class="mb-0">{{ module.title }}</h5>
            </div>
            <p class="text-muted mb-0">{{ module.description }}</p>
            <div class="mt-auto pt-2">
              <a :href="module.to" class="btn btn-sm btn-primary">
                Mở bảng dữ liệu
              </a>
            </div>
          </BCardBody>
        </BCard>
      </BCol>
    </BRow>
  </Layout>
</template>
