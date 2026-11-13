<template>
  <div class="nodes-page">
    <div class="card">
      <h2>Mạng Lưới VPS & Phân Bổ Cổng Mạng (Host Port Allocation)</h2>
      <p class="subtitle">Bảng ánh xạ cổng tránh xung đột 100% với dự án WeConstruction trên cùng VPS</p>

      <table class="port-table">
        <thead>
          <tr>
            <th>Dịch Vụ (Service)</th>
            <th>MER Host Port</th>
            <th>WeConstruction Port</th>
            <th>Ghi Chú Độc Lập</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>HTTP Gateway</strong></td>
            <td><code class="green">8082</code></td>
            <td><code>8080</code></td>
            <td>Hoàn toàn tách biệt</td>
          </tr>
          <tr>
            <td><strong>HTTPS Gateway</strong></td>
            <td><code class="green">8442</code></td>
            <td><code>8440</code></td>
            <td>Hoàn toàn tách biệt</td>
          </tr>
          <tr>
            <td><strong>MySQL 8.0</strong></td>
            <td><code class="green">13309</code></td>
            <td><code>13308</code></td>
            <td>Không xung đột socket</td>
          </tr>
          <tr>
            <td><strong>Redis 7</strong></td>
            <td><code class="green">16381</code></td>
            <td><code>16380</code></td>
            <td>Không xung đột memory cache</td>
          </tr>
          <tr>
            <td><strong>phpMyAdmin</strong></td>
            <td><code class="green">8086</code></td>
            <td><code>8085</code></td>
            <td>GUI quản trị riêng biệt</td>
          </tr>
          <tr>
            <td><strong>Swagger OpenAPI</strong></td>
            <td><code class="green">8089</code></td>
            <td><code>8088</code></td>
            <td>Tài liệu độc lập</td>
          </tr>
          <tr>
            <td><strong>Backend CMS</strong></td>
            <td><code class="green">8002</code></td>
            <td><code>8000</code></td>
            <td>Laravel FPM độc lập</td>
          </tr>
          <tr>
            <td><strong>Frontend Web</strong></td>
            <td><code class="green">3001</code></td>
            <td><code>3000</code></td>
            <td>Nuxt 3 mercms.shop</td>
          </tr>
          <tr>
            <td><strong>Affiliate Web</strong></td>
            <td><code class="green">3002</code></td>
            <td>--</td>
            <td>Nuxt 3 affiliate.mercms.shop</td>
          </tr>
          <tr>
            <td><strong>Controller Web</strong></td>
            <td><code class="green">3003</code></td>
            <td>--</td>
            <td>Nuxt 3 controller.mercms.shop</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.card {
  background: var(--dark-card);
  border: 1px solid var(--dark-border);
  border-radius: 0.75rem;
  padding: 2rem;
}
.card h2 {
  font-size: 1.4rem;
}
.subtitle {
  color: var(--text-muted);
  font-size: 0.85rem;
  margin-bottom: 1.5rem;
}
.port-table {
  width: 100%;
  border-collapse: collapse;
}
.port-table th, .port-table td {
  padding: 0.9rem 1rem;
  border-bottom: 1px solid var(--dark-border);
  text-align: left;
  font-size: 0.9rem;
}
.port-table th {
  color: var(--text-muted);
  background: rgba(255, 255, 255, 0.02);
}
.port-table code {
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
}
.port-table code.green {
  background: rgba(16, 185, 129, 0.15);
  color: var(--success);
  font-weight: 700;
}
</style>

