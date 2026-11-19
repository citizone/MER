<template>
  <div
    class="preview"
    role="img"
    aria-label="Tổng quan minh họa: doanh thu 24,8 triệu, thực thu 21,6 triệu, 42 đơn và ba việc cần xử lý. Dữ liệu giả lập."
  >
    <div class="preview-bar">
      <span v-for="i in 3" :key="i" class="preview-dot" /><span
        class="preview-address"
        >MER-CMS / Tổng quan</span
      >
    </div>
    <div class="preview-layout">
      <div class="preview-rail" aria-hidden="true">
        <b>m.</b><span>▦</span><span>▤</span><span>◇</span><span>▥</span
        ><span>⚙</span>
      </div>
      <div class="preview-content">
        <div class="preview-heading">
          <div>
            <div class="preview-title">Một ngày kinh doanh tốt.</div>
            <div class="preview-date">Cửa hàng Trung tâm · Hôm nay</div>
          </div>
          <span class="preview-label">Dữ liệu minh họa</span>
        </div>
        <div class="preview-stats">
          <div class="preview-stat">
            <span>Doanh thu</span><strong>24.800.000 ₫</strong
            ><small>42 đơn đã chốt</small>
          </div>
          <div class="preview-stat">
            <span>Tiền thực thu</span><strong>21.600.000 ₫</strong
            ><small>Theo phiếu thu</small>
          </div>
          <div class="preview-stat">
            <span>Đơn cần xử lý</span><strong>03</strong
            ><small>Chờ xác minh</small>
          </div>
        </div>
        <div class="preview-chart">
          <h3>Nhịp bán hàng trong ngày</h3>
          <div class="preview-bars" aria-hidden="true">
            <span
              v-for="(height, index) in [
                22, 38, 30, 56, 82, 64, 90, 73, 57, 44,
              ]"
              :key="index"
              :style="{ height: height + '%' }"
            />
          </div>
          <div class="preview-chart-labels">
            <span>08:00</span><span>12:00</span><span>16:00</span
            ><span>20:00</span>
          </div>
        </div>
        <div class="preview-alert">
          <span aria-hidden="true">◷</span
          ><span>3 giao dịch cần xác minh thanh toán</span><b>Xem chi tiết →</b>
        </div>
      </div>
    </div>
  </div>
</template>
