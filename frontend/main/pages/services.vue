<template>
  <div class="container">
    <header class="page-intro">
      <span class="eyebrow">Giải pháp theo nhu cầu</span>
      <h1>Chọn việc cần cải thiện.<br />Tìm cách bắt đầu phù hợp.</h1>
      <p>
        Lọc theo mô hình kinh doanh, tìm phân hệ và gửi nhu cầu cụ thể cho
        MER-CMS. Phạm vi cung cấp sẽ được xác nhận theo từng dự án.
      </p>
    </header>
    <div class="notice">
      Các phân hệ đang được phát triển theo từng giai đoạn. Khả năng kết nối
      ngân hàng, chuyển dữ liệu và module ngành cần được xác nhận trước khi
      triển khai.
    </div>
    <div class="filter-row" aria-label="Lọc theo mô hình kinh doanh">
      <button
        class="filter-chip"
        :aria-pressed="industry === ''"
        @click="selectIndustry('')"
      >
        Tất cả mô hình</button
      ><button
        v-for="item in industries"
        :key="item.key"
        class="filter-chip"
        :aria-pressed="industry === item.key"
        @click="selectIndustry(item.key)"
      >
        {{ item.name }}
      </button>
    </div>
    <div class="solution-toolbar">
      <div class="form-field">
        <label for="solution-search">Bạn đang tìm phân hệ nào?</label
        ><input
          id="solution-search"
          v-model="search"
          class="input"
          type="search"
          placeholder="Ví dụ: kho, đơn hàng, lịch hẹn…"
        />
      </div>
      <span role="status">{{ filtered.length }} phân hệ phù hợp</span>
    </div>
    <div v-if="filtered.length" class="solutions-grid">
      <article
        v-for="item in filtered"
        :key="item.key"
        class="panel solution-card"
      >
        <span
          class="state-pill"
          :class="{ warning: item.status === 'planned' }"
          >{{
            item.status === 'planned'
              ? 'Trong lộ trình'
              : 'Trao đổi phạm vi triển khai'
          }}</span
        >
        <h2>{{ item.name }}</h2>
        <p>{{ item.text }}</p>
        <NuxtLink
          :to="{ path: '/contact', query: { solution: item.name, industry } }"
          class="text-link"
          >Trao đổi về phân hệ này →</NuxtLink
        >
      </article>
    </div>
    <div v-else class="empty-state">
      <p>
        Chưa tìm thấy phân hệ phù hợp. Thử từ khóa khác hoặc xem tất cả mô hình.
      </p>
      <button
        class="btn btn-outline"
        @click="clearFilters"
      >
        Xóa bộ lọc
      </button>
    </div>
    <div class="cta-panel solution-cta">
      <div>
        <h2>Chưa chắc nên bắt đầu từ đâu?</h2>
        <p>
          Thử luồng đối soát minh họa hoặc cùng chúng tôi xác định phạm vi đầu
          tiên.
        </p>
      </div>
      <NuxtLink to="/experience" class="btn">Xem trải nghiệm →</NuxtLink>
    </div>
  </div>
</template>
<script setup lang="ts">
import { industries, solutions } from '~/data/solutions'
const route = useRoute()
const router = useRouter()
const search = ref('')
function clearFilters() {
  search.value = ''
  selectIndustry('')
}
const industry = computed(() =>
  industries.some((i) => i.key === route.query.industry)
    ? String(route.query.industry)
    : '',
)
function selectIndustry(value: string) {
  router.replace({ query: { ...route.query, industry: value || undefined } })
}
const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .toLowerCase()
const filtered = computed(() =>
  solutions.filter(
    (item) =>
      (!industry.value || item.industries.includes(industry.value)) &&
      normalize(item.name + ' ' + item.text).includes(
        normalize(search.value.trim()),
      ),
  ),
)
useSeoMeta({
  title: 'Giải pháp theo nhu cầu | MER-CMS',
  description:
    'Khám phá các phân hệ MER-CMS theo mô hình bán lẻ, bán buôn, chuỗi cửa hàng và dịch vụ. Chọn phạm vi phù hợp cho giai đoạn phát triển tiếp theo.',
})
</script>
<style scoped>
.solution-toolbar {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 24px;
  margin: 28px 0;
}
.solution-toolbar .form-field {
  width: min(450px, 100%);
}
.solution-toolbar > span {
  font-size: 12px;
  color: var(--muted);
  padding-bottom: 12px;
}
.solutions-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}
.solution-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 18px;
}
.solution-card h2 {
  font-size: 21px;
}
.solution-card p {
  font-size: 13px;
  flex: 1;
}
.solution-card .text-link {
  font-size: 11px;
}
.solution-cta {
  margin-top: 48px;
}
.empty-state button {
  margin-top: 20px;
}
@media (max-width: 1000px) {
  .solutions-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 600px) {
  .solutions-grid {
    grid-template-columns: 1fr;
  }
  .solution-toolbar {
    align-items: start;
    flex-direction: column;
    gap: 10px;
  }
}
</style>
