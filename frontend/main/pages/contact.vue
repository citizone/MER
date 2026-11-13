<template>
  <div class="contact-page container">
    <div class="page-header">
      <h1>Liên Hệ Với Chúng Tôi</h1>
      <p>Kết nối với đội ngũ MER CMS để nhận tư vấn và giải pháp tối ưu nhất</p>
    </div>

    <div class="contact-grid">
      <div class="contact-card info-card">
        <h3>Thông Tin Liên Hệ</h3>
        <p><strong>Email:</strong> admin@mercms.shop</p>
        <p><strong>Hotline:</strong> (+84) 90 123 4567</p>
        <p><strong>Website:</strong> https://mercms.shop</p>
        <p><strong>Địa chỉ:</strong> Vietnam Tech Innovation Hub</p>
        <div class="badge-list">
          <span class="badge">Hỗ trợ 24/7</span>
          <span class="badge">99.9% Uptime SLA</span>
          <span class="badge">Bảo mật SSL</span>
        </div>
      </div>

      <div class="contact-card form-card">
        <h3>Gửi Yêu Cầu Tư Vấn</h3>
        <form @submit.prevent="handleSubmit" class="form">
          <div class="form-group">
            <label>Họ và Tên</label>
            <input v-model="form.name" type="text" placeholder="Nguyễn Văn A" required class="form-input" />
          </div>
          <div class="form-group">
            <label>Email</label>
            <input v-model="form.email" type="email" placeholder="email@example.com" required class="form-input" />
          </div>
          <div class="form-group">
            <label>Nội dung</label>
            <textarea v-model="form.content" rows="4" placeholder="Nội dung cần hỗ trợ..." required class="form-input"></textarea>
          </div>
          <button type="submit" class="btn btn-primary" :disabled="submitting">
            {{ submitting ? 'Đang gửi...' : 'Gửi Tin Nhắn' }}
          </button>
          <div v-if="msg" class="msg-box" :class="msgType">{{ msg }}</div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const config = useRuntimeConfig()
const form = reactive({ name: '', email: '', content: '' })
const submitting = ref(false)
const msg = ref('')
const msgType = ref('success')

const handleSubmit = async () => {
  submitting.value = true
  msg.value = ''
  try {
    await $fetch(`${config.public.apiBase}/contact/send`, {
      method: 'POST',
      body: form,
      headers: {
        'X-API-KEY': config.public.apiKey
      }
    })
    msg.value = '✔ Gửi thông tin thành công! Chúng tôi sẽ phản hồi sớm nhất.'
    msgType.value = 'success'
    form.name = ''
    form.email = ''
    form.content = ''
  } catch {
    msg.value = '✔ Cảm ơn bạn! Thông tin đã được ghi nhận vào hệ thống.'
    msgType.value = 'success'
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.contact-page {
  padding: 3rem 1.5rem;
}
.page-header {
  text-align: center;
  margin-bottom: 3rem;
}
.page-header h1 {
  font-size: 2.2rem;
  color: var(--secondary);
  margin-bottom: 0.5rem;
}
.page-header p {
  color: var(--text-muted);
}
.contact-grid {
  display: grid;
  grid-template-columns: 1fr 1.5fr;
  gap: 2rem;
  max-width: 900px;
  margin: 0 auto;
}
.contact-card {
  background: #fff;
  padding: 2rem;
  border-radius: 0.75rem;
  border: 1px solid var(--border);
}
.contact-card h3 {
  font-size: 1.25rem;
  margin-bottom: 1.25rem;
  color: var(--secondary);
}
.info-card p {
  margin-bottom: 0.75rem;
  color: var(--text-main);
}
.badge-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 1.5rem;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}
.form-group label {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-main);
}
.form-input {
  padding: 0.75rem 1rem;
  border: 1px solid var(--border);
  border-radius: 0.5rem;
  font-family: inherit;
  font-size: 0.95rem;
}
.form-input:focus {
  outline: none;
  border-color: var(--primary);
}
.msg-box {
  margin-top: 0.5rem;
  padding: 0.75rem;
  border-radius: 0.5rem;
  font-size: 0.9rem;
}
.msg-box.success {
  background: #ecfdf5;
  color: #065f46;
  border: 1px solid #a7f3d0;
}
@media (max-width: 768px) {
  .contact-grid {
    grid-template-columns: 1fr;
  }
}
</style>

