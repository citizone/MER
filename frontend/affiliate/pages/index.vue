<template>
  <div class="dashboard">
    <div class="welcome-box">
      <div>
        <h2>Xin chào, Đối Tác MER! 👋</h2>
        <p>Theo dõi lưu lượng giới thiệu, số lượt nhấp và hoa hồng phát sinh theo thời gian thực.</p>
      </div>
      <NuxtLink to="/links" class="btn btn-primary">+ Tạo Link Giới Thiệu Mới</NuxtLink>
    </div>

    <!-- Stats Grid -->
    <div class="stats-grid">
      <div class="stat-card" v-for="s in stats" :key="s.title">
        <span class="stat-title">{{ s.title }}</span>
        <div class="stat-value">{{ s.value }}</div>
        <span class="stat-sub" :class="{ up: s.up }">{{ s.sub }}</span>
      </div>
    </div>

    <!-- Recent Conversions Table -->
    <div class="table-card">
      <div class="card-header">
        <h3>Lịch Sử Chuyển Đổi & Hoa Hồng Gần Đây</h3>
        <NuxtLink to="/payouts" class="view-all">Xem tất cả &rarr;</NuxtLink>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th>Thời Gian</th>
            <th>Mã Đơn / Referral</th>
            <th>Gói Dịch Vụ</th>
            <th>Giá Trị</th>
            <th>Hoa Hồng (20%)</th>
            <th>Trạng Thái</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in recentOrders" :key="r.id">
            <td>{{ r.date }}</td>
            <td><code>{{ r.code }}</code></td>
            <td>{{ r.plan }}</td>
            <td>{{ r.amount }}</td>
            <td class="commission-col">+{{ r.commission }}</td>
            <td><span class="status-badge" :class="r.statusClass">{{ r.status }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
const stats = [
  { title: 'Tổng Hoa Hồng Đã Nhận', value: '45.280.000 ₫', sub: '+18.5% so với tháng trước', up: true },
  { title: 'Hoa Hồng Chờ Duyệt', value: '8.400.000 ₫', sub: '4 đơn hàng đang xử lý', up: false },
  { title: 'Tổng Lượt Nhấp (Clicks)', value: '12.450', sub: '+320 clicks trong 24h', up: true },
  { title: 'Tỷ Lệ Chuyển Đổi (CR)', value: '3.82%', sub: 'Cao hơn mức trung bình 2.5%', up: true }
]

const recentOrders = [
  { id: 1, date: '13/11/2026', code: 'REF-MER-9921', plan: 'Enterprise Agency Suite', amount: '25.000.000 ₫', commission: '5.000.000 ₫', status: 'Đã Duyệt', statusClass: 'approved' },
  { id: 2, date: '12/11/2026', code: 'REF-MER-9844', plan: 'Headless CMS Pro', amount: '12.000.000 ₫', commission: '2.400.000 ₫', status: 'Đã Duyệt', statusClass: 'approved' },
  { id: 3, date: '11/11/2026', code: 'REF-MER-9710', plan: 'Digital Commerce License', amount: '5.000.000 ₫', commission: '1.000.000 ₫', status: 'Chờ Xử Lý', statusClass: 'pending' }
]
</script>

<style scoped>
.welcome-box {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #ffffff;
  padding: 2rem;
  border-radius: 0.75rem;
  border: 1px solid var(--border);
  margin-bottom: 2rem;
}
.welcome-box h2 {
  font-size: 1.5rem;
  color: var(--secondary);
  margin-bottom: 0.25rem;
}
.welcome-box p {
  color: var(--text-muted);
  font-size: 0.95rem;
}
.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1.5rem;
  margin-bottom: 2rem;
}
.stat-card {
  background: #ffffff;
  padding: 1.75rem;
  border-radius: 0.75rem;
  border: 1px solid var(--border);
}
.stat-title {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-muted);
}
.stat-value {
  font-size: 1.75rem;
  font-weight: 800;
  color: var(--secondary);
  margin: 0.5rem 0;
}
.stat-sub {
  font-size: 0.8rem;
  color: var(--text-muted);
}
.stat-sub.up {
  color: var(--success);
  font-weight: 600;
}
.table-card {
  background: #ffffff;
  border-radius: 0.75rem;
  border: 1px solid var(--border);
  overflow: hidden;
}
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem;
  border-bottom: 1px solid var(--border);
}
.card-header h3 {
  font-size: 1.15rem;
  color: var(--secondary);
}
.view-all {
  color: var(--primary);
  font-size: 0.9rem;
  font-weight: 600;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}
.data-table th, .data-table td {
  padding: 1rem 1.5rem;
  border-bottom: 1px solid var(--border);
  font-size: 0.9rem;
}
.data-table th {
  background: #f8fafc;
  color: var(--text-muted);
  font-weight: 600;
}
.commission-col {
  color: var(--success);
  font-weight: 700;
}
.status-badge {
  display: inline-block;
  padding: 0.2rem 0.6rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
}
.status-badge.approved {
  background: #dcfce7;
  color: #15803d;
}
.status-badge.pending {
  background: #fef3c7;
  color: #b45309;
}
</style>

