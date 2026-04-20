<script setup>
defineProps({
  widgets: {
    type: Array,
    required: true,
  },
  badgeVariant: {
    type: String,
    default: "warning",
  },
});
</script>

<template>
  <BRow class="g-3 metric-widgets-grid">
    <BCol xxl="3" xl="6" md="6" v-for="(item, index) of widgets" :key="item?.key || index">
      <BCard no-body class="card-animate metric-widget-card h-100">
        <BCardBody class="d-flex flex-column">
          <div class="d-flex align-items-start justify-content-between gap-2">
            <p class="metric-widget-label text-uppercase fw-medium text-muted mb-0">{{ item.label }}</p>
            <h5 v-if="item.percentage" :class="`text-${item.percentageClass || 'muted'} fs-14 mb-0 text-nowrap`">
              <i v-if="item.icon" :class="`${item.icon} fs-13 align-middle`"></i>
              {{ item.percentage }}
            </h5>
          </div>

          <div class="d-flex align-items-end justify-content-between gap-3 mt-3">
            <div class="min-w-0 flex-grow-1">
              <h4 class="metric-widget-value fw-semibold ff-secondary mb-2 text-truncate">
                {{ item.prefix }}{{ item.counter }}{{ item.suffix }}
              </h4>

              <div class="d-flex flex-wrap align-items-center gap-1">
                <BBadge v-if="item.badge" :class="`bg-${badgeVariant}`">{{ item.badge }}</BBadge>
                <span v-if="item.caption" class="text-muted small">{{ item.caption }}</span>
              </div>
            </div>

            <div class="avatar-sm shrink-0">
              <span class="avatar-title bg-light rounded fs-3 metric-widget-icon">
                <slot name="icon" :item="item">
                  <i class="ri-bar-chart-line text-primary"></i>
                </slot>
              </span>
            </div>
          </div>
        </BCardBody>
      </BCard>
    </BCol>
  </BRow>
</template>

<style scoped>
.metric-widget-card :deep(.card-body) {
  padding: 1rem;
}

.metric-widget-label {
  font-size: 0.74rem;
  line-height: 1.28;
  min-height: 1.9rem;
  letter-spacing: 0.03em;
}

.metric-widget-value {
  font-size: clamp(1.05rem, 1.35vw, 1.45rem);
  line-height: 1.2;
}

.metric-widget-icon :deep(svg),
.metric-widget-icon :deep(i) {
  width: 1.15rem;
  height: 1.15rem;
}

@media (max-width: 575.98px) {
  .metric-widget-card :deep(.card-body) {
    padding: 0.875rem;
  }

  .metric-widget-label {
    min-height: auto;
  }

  .metric-widget-value {
    font-size: 1.1rem;
  }
}
</style>
