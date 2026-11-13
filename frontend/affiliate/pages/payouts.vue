<template>
  <div class="payouts-page">
    <div class="card">
      <div class="card-header">
        <div>
          <h2>Quản Lý Rút Tiền & Thanh Toán Hoa Hồng</h2>
          <p class="subtitle">Số dư khả dụng: <strong class="balance">45.280.000 ₫</strong> (Tối thiểu rút: 500.000 ₫)</p>
        </div>
        <button class="btn btn-primary" @click="requestPayout">Yêu Cầu Rút Tiền</button>
      </div>

      <h3 style="margin-top: 2rem; margin-bottom: 1rem;">Lịch Sử Giao Dịch</h3>
      <table class="data-table">
        <thead>
          <tr>
            <th>Mã Giao Dịch</th>
            <th>Ngày Yêu Cầu</th>
            <th>Số Tiền</th>
            <th>Tài Khoản Nhận</th>
            <th>Trạng Thái</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><code>PO-2026-1101</code></td>
            <td>01/11/2026</td>
            <td><strong>20.000.000 ₫</strong></td>
            <td>Techcombank - 190334882910</td>
            <td><span class="badge-done">Đã Thanh Toán</span></td>
          </tr>
          <tr>
            <td><code>PO-2026-1015</code></td>
            <td>15/10/2026</td>
            <td><strong>15.000.000 ₫</strong></td>
            <td>MB Bank - 0908821999</td>
            <td><span class="badge-done">Đã Thanh Toán</span></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
const requestPayout = () => {
  alert('Yêu cầu rút tiền đã được gửi tới ban quản trị MER CMS. Tiền sẽ về tài khoản trong 24 giờ làm việc!')
}
</script>

<style scoped>
.card {
  background: #ffffff;
  padding: 2.5rem;
  border-radius: 0.75rem;
  border: 1px solid var(--border);
}
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid var(--border);
  padding-bottom: 1.5rem;
}
.card-header h2 {
  font-size: 1.5rem;
  color: var(--secondary);
}
.subtitle {
  color: var(--text-muted);
  margin-top: 0.25rem;
}
.balance {
  color: #10b981;
  font-size: 1.15rem;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
}
.data-table th, .data-table td {
  padding: 1rem;
  border-bottom: 1px solid var(--border);
  text-align: left;
  font-size: 0.9rem;
}
.data-table th {
  background: #f8fafc;
  color: var(--text-muted);
}
.badge-done {
  background: #dcfce7;
  color: #15803d;
  padding: 0.2rem 0.6rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
}
</style>

