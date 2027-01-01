<script setup lang="ts">
useMerSeo({
  title: "MER Team — Hệ thống website, MER Tech, MER Market",
  description: "Leader team dev MER code tay theo Figma, team Design/Dev/QA, bảo trì dài hạn, gặp trực tiếp tại Sài Gòn.",
  path: "/",
});
const areas = [
  { title: "Hệ thống Website", text: "Website doanh nghiệp, bán hàng, ERP/CRM theo Figma, quản trị trong admin, bảo trì dài hạn.", to: "/giai-phap" },
  { title: "MER Tech", text: "Linh kiện, máy tính, laptop, PC, điện thoại, máy tính bảng — hàng thật, giá thật.", to: "/mer-tech" },
  { title: "MER Market", text: "Đồ ăn, ăn vặt và rao vặt kiểu chợ online — đăng tin, duyệt tin, tra cứu đơn bằng QR.", to: "/mer-market" },
];
</script>

<template>
  <section class="mer-hero">
    <h1>Hệ thống website vận hành thật, không phải trang mẫu</h1>
    <p>Leader team dev MER code tay theo Figma, team Design/Dev/QA, o Sài Gòn gap truc tiep duoc.</p>
    <p>
      <NuxtLink class="mer-btn" to="/mer-tech">Xem MER Tech</NuxtLink>
      <NuxtLink class="mer-btn mer-btn-light" to="/tra-cuu">Tra cứu đơn bang QR</NuxtLink>
    </p>
  </section>
  <section class="mer-grid">
    <article v-for="a in areas" :key="a.title" class="mer-card">
      <h2>{{ a.title }}</h2>
      <p>{{ a.text }}</p>
      <NuxtLink :to="a.to">Xem chi tiết</NuxtLink>
    </article>
  </section>
</template>
