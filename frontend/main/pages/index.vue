<template>
  <div>
    <section class="hero">
      <div class="container hero-grid">
        <div class="hero-copy">
          <span class="pill"
            ><span class="pill-dot" /> Một nền tảng. Nhiều nhịp kinh
            doanh.</span
          >
          <h1>Bán hàng liền mạch.<br />Vận hành <em>rõ ràng.</em></h1>
          <p>
            Từ đơn hàng đầu tiên đến từng chi nhánh. Kết nối hàng hóa, bán hàng
            và dữ liệu vận hành để bạn dành thời gian cho việc kinh doanh.
          </p>
          <div class="hero-actions">
            <NuxtLink to="/contact" class="btn btn-primary"
              >Trao đổi nhu cầu →</NuxtLink
            ><NuxtLink to="/experience" class="btn btn-outline"
              >Xem trải nghiệm →</NuxtLink
            >
          </div>
          <p class="hero-note">
            Bắt đầu từ nhu cầu thực tế. Chọn phạm vi phù hợp với cửa hàng.
          </p>
        </div>
        <div class="hero-visual">
          <DashboardPreview /><span class="hero-annotation"
            >Một góc nhìn chung cho công việc mỗi ngày →</span
          >
        </div>
      </div>
    </section>
    <div class="trust-line">
      <div class="container trust-inner">
        <span>THIẾT KẾ CHO CÁCH BẠN LÀM VIỆC</span
        ><strong><i aria-hidden="true">◉</i> Cửa hàng bán lẻ</strong
        ><strong><i aria-hidden="true">▦</i> Bán buôn & phân phối</strong
        ><strong><i aria-hidden="true">⌘</i> Chuỗi nhiều chi nhánh</strong>
      </div>
    </div>
    <section class="section container">
      <div class="section-header">
        <div>
          <span class="eyebrow">Bớt rời rạc. Thêm kiểm soát.</span>
          <h2>Công việc kết nối.<br />Quyết định có cơ sở.</h2>
        </div>
        <p>
          Không bắt đầu bằng một danh sách tính năng dài. Bắt đầu từ ba câu hỏi
          của người làm kinh doanh.
        </p>
      </div>
      <div class="workflow-grid">
        <article v-for="item in workflows" :key="item.no" class="workflow-card">
          <span class="step-index">{{ item.no }} / {{ item.tag }}</span>
          <h3>{{ item.title }}</h3>
          <p>{{ item.text }}</p>
          <NuxtLink :to="item.to" class="text-link"
            >{{ item.action }} →</NuxtLink
          >
        </article>
      </div>
    </section>
    <section class="section industry-section">
      <div class="container">
        <div class="section-header">
          <div>
            <span class="eyebrow">Chọn đúng phạm vi</span>
            <h2>Kinh doanh khác nhau.<br />Cách bắt đầu cũng vậy.</h2>
          </div>
          <NuxtLink to="/services" class="text-link"
            >Khám phá các phân hệ →</NuxtLink
          >
        </div>
        <div class="industry-grid">
          <NuxtLink
            v-for="industry in industries"
            :key="industry.key"
            :to="`/services?industry=${industry.key}`"
            class="industry-card"
            ><span class="industry-symbol" aria-hidden="true">{{
              industry.symbol
            }}</span>
            <h3>{{ industry.name }}</h3>
            <p>{{ industry.text }}</p>
            <span>Xem lộ trình phù hợp →</span></NuxtLink
          >
        </div>
      </div>
    </section>
    <section class="section container split-section">
      <div>
        <span class="eyebrow">Phát triển cùng doanh nghiệp</span>
        <h2>Đủ rõ để bắt đầu.<br />Đủ mở để đi xa.</h2>
        <p>
          MER-CMS hướng tới một dòng dữ liệu xuyên suốt: bán hàng → kho → tiền →
          báo cáo. Mỗi giai đoạn được xác định bằng phạm vi và kết quả nghiệm
          thu.
        </p>
        <div class="hero-actions">
          <NuxtLink to="/services" class="text-link"
            >Tìm giải pháp cho bạn →</NuxtLink
          >
        </div>
      </div>
      <div class="principle-list">
        <article
          v-for="(item, i) in principles"
          :key="item.title"
          class="principle"
        >
          <span>0{{ i + 1 }}</span>
          <div>
            <h3>{{ item.title }}</h3>
            <p>{{ item.text }}</p>
          </div>
        </article>
      </div>
    </section>
    <section class="container">
      <div class="cta-panel">
        <div>
          <h2>Nhịp kinh doanh của bạn,<br />điểm bắt đầu của chúng tôi.</h2>
          <p>Chia sẻ ngành hàng, quy mô và công việc bạn muốn cải thiện.</p>
        </div>
        <NuxtLink to="/contact" class="btn"
          >Cùng tìm cách làm tốt hơn →</NuxtLink
        >
      </div>
    </section>
  </div>
</template>
<script setup lang="ts">
import { industries } from '~/data/solutions'
useSeoMeta({
  title: 'MER-CMS – Quản lý bán hàng và vận hành doanh nghiệp',
  description:
    'Khám phá MER-CMS: kết nối hàng hóa, bán hàng, kho và dữ liệu vận hành. Chọn giải pháp phù hợp với cửa hàng, bán buôn và chuỗi nhiều chi nhánh.',
})
const workflows = [
  {
    no: '01',
    tag: 'BÁN HÀNG',
    title: 'Đơn nào cần xử lý?',
    text: 'Theo dõi đơn hàng và công việc tiếp theo trong một luồng quản lý rõ ràng.',
    action: 'Khám phá bán hàng',
    to: '/services?industry=retail',
  },
  {
    no: '02',
    tag: 'HÀNG HÓA & KHO',
    title: 'Hàng đang ở đâu?',
    text: 'Tổ chức sản phẩm, SKU và kho hàng. Tìm đúng thông tin để chủ động vận hành.',
    action: 'Khám phá hàng hóa',
    to: '/services?industry=wholesale',
  },
  {
    no: '03',
    tag: 'SỐ LIỆU & KIỂM SOÁT',
    title: 'Điều gì cần chú ý?',
    text: 'Đọc báo cáo, theo dõi cảnh báo và quay lại dữ liệu nguồn để tìm việc cần làm.',
    action: 'Xem trải nghiệm minh họa',
    to: '/experience',
  },
]
const principles = [
  {
    title: 'Nghiệp vụ trước, công cụ sau',
    text: 'Chốt luồng công việc và mục tiêu pilot trước khi mở rộng phân hệ.',
  },
  {
    title: 'Số liệu cần có nguồn',
    text: 'Thiết kế phân biệt doanh thu, tiền thực thu và lợi nhuận; chỉ số phải giải thích được.',
  },
  {
    title: 'Mở rộng theo từng bước',
    text: 'Chuyển dữ liệu, đối soát QR và kết nối đối tác có lộ trình riêng, được công bố theo mức sẵn sàng.',
  },
]
</script>
