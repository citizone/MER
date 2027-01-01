<script setup lang="ts">
useMerSeo({
  title: "Giải pháp hệ thống website — MER Team",
  description: "MER Platform: CORE bắt buộc + pack ngành + module chọn thêm, frontend riêng theo Figma, không xây lại backend/admin khi mở rộng.",
  path: "/giai-phap",
});
const packs = [
  { title: "Bán lẻ / phân phối 3–10 điểm bán", text: "Kho, tiền, công nợ tập trung một hệ thống; pilot 30 ngày một chi nhánh đo hoàn vốn rồi mở rộng." },
  { title: "F&B / quán / chuỗi nhỏ", text: "POS tại quầy, màn hình pha chế, VietQR theo đơn, nguyên liệu định lượng tự trừ, chốt ca, sổ quỹ, lời/lỗ theo món." },
  { title: "Website doanh nghiệp / thương mại điện tử", text: "Frontend theo Figma, quản trị nội dung/sản phẩm/đơn trong admin, SEO chuẩn Google, song ngữ Việt/Anh." },
  { title: "MER Tech / MER Market", text: "Catalog linh kiện/laptop/điện thoại và chợ ăn vặt/rao vặt chạy chung nền tảng, tra cứu đơn bằng QR." },
];
</script>

<template>
  <h1>Giải pháp MER Platform</h1>
  <p class="mer-muted">Một nền tảng, hai mục tiêu: vận hành thật cho MER và dựng hệ thống cho mọi dự án/quy mô — CORE bắt buộc, pack ngành, module chọn thêm, frontend riêng theo Figma. Thêm/cập nhật/gỡ module không xây lại backend/admin.</p>
  <section class="mer-grid">
    <article v-for="p in packs" :key="p.title" class="mer-card">
      <h2>{{ p.title }}</h2>
      <p>{{ p.text }}</p>
    </article>
  </section>
  <p style="margin-top:22px">
    <NuxtLink class="mer-btn" to="/lien-he">Đặt lịch tư vấn</NuxtLink>
    <a class="mer-btn mer-btn-light" href="https://zalo.me/0938788091" target="_blank" rel="noopener">Zalo 093.878.8091</a>
  </p>
</template>
