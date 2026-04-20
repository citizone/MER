<script>
/**
 * Thẻ thống kê dùng cho dashboard: tiêu đề, giá trị, icon, badge, trend.
 */
export default {
  props: {
    title: { type: String, default: "" },
    value: { type: [String, Number], default: "0" },
    icon: { type: String, default: "ri-dashboard-2-line" },
    badge: { type: String, default: "" },
    trend: { type: String, default: "" },
    trendUp: { type: Boolean, default: true },
  },
};
</script>

<template>
  <BCard no-body class="card-animate stat-card h-100">
    <BCardBody class="d-flex flex-column">
      <div class="d-flex align-items-start justify-content-between gap-2">
        <p class="stat-card-title text-uppercase fw-medium text-muted mb-0">{{ title }}</p>

        <div v-if="trend" class="flex-shrink-0">
          <h5 :class="trendUp ? 'text-success fs-14 mb-0 text-nowrap' : 'text-danger fs-14 mb-0 text-nowrap'">
            <i class="ri-arrow-right-up-line fs-13 align-middle"></i>
            {{ trend }}
          </h5>
        </div>
      </div>

      <div class="d-flex align-items-end justify-content-between gap-3 mt-3">
        <div class="min-w-0 flex-grow-1">
          <h4 class="stat-card-value fw-semibold ff-secondary mb-2 text-truncate">{{ value }}</h4>

          <div class="d-flex flex-wrap align-items-center gap-1">
            <BBadge v-if="badge" class="bg-primary">{{ badge }}</BBadge>
            <span class="text-muted small">{{ badge ? "bản ghi" : "" }}</span>
          </div>
        </div>

        <div class="avatar-sm flex-shrink-0">
          <span class="avatar-title bg-light rounded fs-3 stat-card-icon">
            <i :class="`${icon} text-primary`"></i>
          </span>
        </div>
      </div>
    </BCardBody>
  </BCard>
</template>

<style scoped>
.stat-card :deep(.card-body) {
  padding: 1rem;
}

.stat-card-title {
  font-size: 0.74rem;
  line-height: 1.28;
  min-height: 1.9rem;
  letter-spacing: 0.03em;
}

.stat-card-value {
  font-size: clamp(1.05rem, 1.35vw, 1.45rem);
  line-height: 1.2;
}

.stat-card-icon :deep(i) {
  line-height: 1;
}

@media (max-width: 575.98px) {
  .stat-card :deep(.card-body) {
    padding: 0.875rem;
  }

  .stat-card-title {
    min-height: auto;
  }

  .stat-card-value {
    font-size: 1.1rem;
  }
}
</style>
