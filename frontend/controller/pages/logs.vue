<template>
  <div class="logs-page">
    <div class="card">
      <div class="card-header">
        <h2>Nhật Ký Hệ Thống & Kiểm Toán (Audit Logs)</h2>
        <button class="btn btn-outline" @click="clearLogs">Dọn Dẹp Màn Hình</button>
      </div>

      <div class="terminal-window">
        <div class="terminal-line" v-for="(l, i) in logLines" :key="i">
          <span class="log-time">[{{ l.time }}]</span>
          <span class="log-tag" :class="l.type">{{ l.tag }}</span>
          <span class="log-text">{{ l.text }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const logLines = ref([
  { time: '12:19:07', type: 'info', tag: 'DOCKER', text: 'Cụm microservices mer_network đã sẵn sàng.' },
  { time: '12:20:15', type: 'success', tag: 'SSL', text: 'Chứng chỉ SSL Let\'s Encrypt cho mercms.shop và 6 subdomains đã xác thực thành công.' },
  { time: '12:22:40', type: 'info', tag: 'API_GATEWAY', text: 'Routing api.mercms.shop proxy chuyển tiếp sang backend:80 an toàn.' },
  { time: '12:25:00', type: 'success', tag: 'MYSQL', text: 'Cơ sở dữ liệu mer_db đã khởi tạo cấu trúc và nạp dữ liệu chuẩn qua seeders.' },
  { time: '12:30:10', type: 'info', tag: 'CRON', text: 'Laravel Scheduler định kỳ mỗi phút đang vận hành trơn tru.' }
])

const clearLogs = () => {
  logLines.value = []
}
</script>

<style scoped>
.card {
  background: var(--dark-card);
  border: 1px solid var(--dark-border);
  border-radius: 0.75rem;
  padding: 2rem;
}
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid var(--dark-border);
  padding-bottom: 1.5rem;
  margin-bottom: 1.5rem;
}
.card-header h2 {
  font-size: 1.4rem;
}
.terminal-window {
  background: #000000;
  border-radius: 0.5rem;
  padding: 1.5rem;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.85rem;
  min-height: 300px;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.log-time {
  color: var(--text-muted);
  margin-right: 0.5rem;
}
.log-tag {
  font-weight: 700;
  margin-right: 0.5rem;
  padding: 0.1rem 0.4rem;
  border-radius: 3px;
  font-size: 0.75rem;
}
.log-tag.info {
  background: #0284c7;
  color: #fff;
}
.log-tag.success {
  background: #10b981;
  color: #fff;
}
.log-text {
  color: #e2e8f0;
}
</style>

