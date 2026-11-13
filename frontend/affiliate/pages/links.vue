<template>
  <div class="links-page">
    <div class="card">
      <h2>Tạo Link Tiếp Thị Liên Kết</h2>
      <p class="subtitle">Tạo đường link chứa mã referral duy nhất của bạn để ghi nhận hoa hồng chính xác 100%.</p>

      <div class="form-section">
        <label>Trang đích muốn giới thiệu</label>
        <select v-model="targetUrl" class="input">
          <option value="https://mercms.shop">Trang chủ (https://mercms.shop)</option>
          <option value="https://mercms.shop/services">Trang Dịch vụ (https://mercms.shop/services)</option>
          <option value="https://mercms.shop/pricing">Bảng giá Enterprise</option>
        </select>

        <label style="margin-top: 1rem;">Mã chiến dịch (tùy chọn)</label>
        <input v-model="campaign" type="text" placeholder="vd: facebook_ads, email_nov2026" class="input" />

        <div class="generated-box">
          <label>Link Tiếp Thị Của Bạn:</label>
          <div class="link-display">
            <code>{{ generatedLink }}</code>
            <button @click="copyLink" class="btn btn-primary">{{ copied ? 'Đã Sao Chép!' : 'Sao Chép' }}</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const targetUrl = ref('https://mercms.shop')
const campaign = ref('')
const copied = ref(false)

const generatedLink = computed(() => {
  const base = `${targetUrl.value}?ref=AFF_MER_USER`
  return campaign.value ? `${base}&utm_campaign=${encodeURIComponent(campaign.value)}` : base
})

const copyLink = () => {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(generatedLink.value)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  }
}
</script>

<style scoped>
.card {
  background: #ffffff;
  padding: 2.5rem;
  border-radius: 0.75rem;
  border: 1px solid var(--border);
  max-width: 800px;
  margin: 0 auto;
}
.card h2 {
  font-size: 1.5rem;
  color: var(--secondary);
  margin-bottom: 0.25rem;
}
.subtitle {
  color: var(--text-muted);
  margin-bottom: 2rem;
}
.form-section {
  display: flex;
  flex-direction: column;
}
label {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-main);
  margin-bottom: 0.35rem;
}
.input {
  padding: 0.75rem 1rem;
  border: 1px solid var(--border);
  border-radius: 0.5rem;
  font-family: inherit;
  font-size: 0.95rem;
}
.generated-box {
  margin-top: 2rem;
  background: #fdf2f8;
  padding: 1.5rem;
  border-radius: 0.5rem;
  border: 1px dashed var(--primary);
}
.link-display {
  display: flex;
  gap: 1rem;
  align-items: center;
  margin-top: 0.5rem;
}
.link-display code {
  flex: 1;
  background: #fff;
  padding: 0.75rem 1rem;
  border-radius: 0.4rem;
  border: 1px solid #fbcfe8;
  font-family: monospace;
  font-size: 0.95rem;
  color: var(--primary);
  overflow-x: auto;
}
</style>

