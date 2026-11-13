<template>
  <div class="api-keys-page">
    <div class="card">
      <div class="card-header">
        <div>
          <h2>Quản Lý API Keys & Phân Quyền</h2>
          <p class="subtitle">API Key dùng để phân quyền và xác thực giữa các Subdomain và Khách hàng bên ngoài</p>
        </div>
        <button class="btn btn-primary" @click="createKey">+ Tạo API Key Mới</button>
      </div>

      <table class="keys-table">
        <thead>
          <tr>
            <th>Tên Nhãn (Label)</th>
            <th>API Token (Sanctum Key)</th>
            <th>Quyền Hạn (Scopes)</th>
            <th>Ngày Tạo</th>
            <th>Trạng Thái</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>System Internal Core</strong></td>
            <td><code>mer_live_sec_5d6dbd1b146025d282b0154a7dc6e793b53be04e432c9ab1e7d7948713b0ef2e</code></td>
            <td><span class="scope-badge">all:admin</span></td>
            <td>13/11/2026</td>
            <td><span class="status-active">Active</span></td>
          </tr>
          <tr>
            <td><strong>Affiliate Portal Worker</strong></td>
            <td><code>mer_affiliate_token_491823901a</code></td>
            <td><span class="scope-badge">affiliate:read,write</span></td>
            <td>13/11/2026</td>
            <td><span class="status-active">Active</span></td>
          </tr>
          <tr>
            <td><strong>Swagger Documentation Client</strong></td>
            <td><code>mer_swagger_public_probe_8819</code></td>
            <td><span class="scope-badge">read:public</span></td>
            <td>13/11/2026</td>
            <td><span class="status-active">Active</span></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
const createKey = () => {
  const name = prompt('Nhập tên định danh cho API Key mới:')
  if (name) {
    alert(`Đã khởi tạo yêu cầu tạo API Key '${name}' qua backend Laravel Sanctum!`)
  }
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
.subtitle {
  color: var(--text-muted);
  font-size: 0.85rem;
  margin-top: 0.25rem;
}
.keys-table {
  width: 100%;
  border-collapse: collapse;
}
.keys-table th, .keys-table td {
  padding: 1rem;
  border-bottom: 1px solid var(--dark-border);
  text-align: left;
  font-size: 0.85rem;
}
.keys-table th {
  color: var(--text-muted);
  background: rgba(255, 255, 255, 0.02);
}
.keys-table code {
  color: var(--primary);
  background: rgba(2, 132, 199, 0.1);
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
}
.scope-badge {
  background: rgba(245, 158, 11, 0.15);
  color: var(--warning);
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  font-size: 0.75rem;
}
.status-active {
  background: rgba(16, 185, 129, 0.15);
  color: var(--success);
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  font-weight: 600;
  font-size: 0.75rem;
}
</style>

