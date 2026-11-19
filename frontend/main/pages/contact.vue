<template>
  <div class="container">
    <header class="page-intro">
      <span class="eyebrow">Cùng tìm cách làm tốt hơn</span>
      <h1>Bắt đầu từ câu chuyện<br />kinh doanh của bạn.</h1>
      <p>
        Cho chúng tôi biết bạn đang vận hành thế nào và công việc nào đang tốn
        thời gian nhất.
      </p>
    </header>
    <div class="contact-grid">
      <aside class="contact-aside">
        <h2>Một cuộc trao đổi.<br />Một phạm vi rõ ràng.</h2>
        <p>
          Chúng ta sẽ cùng xác định nhu cầu, các phân hệ phù hợp và bước thử
          nghiệm đầu tiên.
        </p>
        <ol>
          <li>Chia sẻ ngành hàng và quy mô</li>
          <li>Chọn luồng công việc cần cải thiện</li>
          <li>Thống nhất phạm vi và cách đánh giá</li>
        </ol>
        <NuxtLink to="/services" class="text-link"
          >Xem các giải pháp trước →</NuxtLink
        >
      </aside>
      <section class="panel">
        <form @submit.prevent="submit" class="contact-form">
          <div class="form-field">
            <label for="contact-name">Họ và tên *</label
            ><input
              id="contact-name"
              v-model="form.name"
              class="input"
              name="name"
              autocomplete="name"
              required
              maxlength="120"
            />
          </div>
          <div class="contact-fields">
            <div class="form-field">
              <label for="contact-email">Email *</label
              ><input
                id="contact-email"
                v-model="form.email"
                class="input"
                name="email"
                autocomplete="email"
                type="email"
                required
                maxlength="120"
              />
            </div>
            <div class="form-field">
              <label for="contact-phone">Số điện thoại</label
              ><input
                id="contact-phone"
                v-model="form.phone"
                class="input"
                name="phone"
                autocomplete="tel"
                type="tel"
                maxlength="30"
              />
            </div>
          </div>
          <div class="form-field">
            <label for="contact-subject">Chủ đề trao đổi</label
            ><input
              id="contact-subject"
              v-model="form.subject"
              class="input"
              maxlength="255"
            />
          </div>
          <div class="form-field">
            <label for="contact-content">Bạn muốn cải thiện điều gì? *</label
            ><textarea
              id="contact-content"
              v-model="form.content"
              class="input"
              name="content"
              rows="6"
              required
              maxlength="5000"
              placeholder="Ngành hàng, số cửa hàng, hệ thống đang dùng và nhu cầu của bạn…"
            />
          </div>
          <p class="field-help">
            Thông tin được gửi tới đội ngũ MER-CMS để phản hồi yêu cầu này. Bạn
            không cần gửi dữ liệu khách hàng, tài khoản hoặc chứng từ kinh
            doanh.
          </p>
          <div
            v-if="message"
            :class="success ? 'success-state' : 'error-state'"
            :role="success ? 'status' : 'alert'"
          >
            {{ message }}
          </div>
          <button type="submit" class="btn btn-primary" :disabled="submitting">
            {{ submitting ? 'Đang gửi yêu cầu…' : 'Gửi yêu cầu tư vấn →' }}
          </button>
        </form>
      </section>
    </div>
  </div>
</template>
<script setup lang="ts">
const route = useRoute()
const selected =
  typeof route.query.solution === 'string'
    ? route.query.solution.slice(0, 200)
    : ''
const form = reactive({
  name: '',
  email: '',
  phone: '',
  subject: selected ? 'Tư vấn: ' + selected : 'Tư vấn MER-CMS',
  content: '',
})
const submitting = ref(false)
const message = ref('')
const success = ref(false)
async function submit() {
  if (submitting.value) return
  submitting.value = true
  message.value = ''
  success.value = false
  try {
    const result = await $fetch<{ success?: boolean }>('/api/contact', {
      method: 'POST',
      body: { ...form },
      retry: 0,
    })
    if (!result.success) throw new Error('Not confirmed')
    success.value = true
    message.value =
      'Đã gửi yêu cầu tư vấn. Cảm ơn bạn đã chia sẻ nhu cầu với MER-CMS.'
    form.name = ''
    form.email = ''
    form.phone = ''
    form.content = ''
  } catch {
    message.value =
      'Chưa xác nhận gửi thành công. Nội dung vẫn được giữ lại; vui lòng kiểm tra kết nối trước khi thử lại.'
  } finally {
    submitting.value = false
  }
}
useSeoMeta({
  title: 'Trao đổi nhu cầu | MER-CMS',
  description:
    'Chia sẻ mô hình kinh doanh và nhu cầu quản lý với MER-CMS để cùng xác định phạm vi triển khai phù hợp.',
})
</script>
<style scoped>
.contact-grid {
  display: grid;
  grid-template-columns: 0.8fr 1.2fr;
  gap: 70px;
  align-items: start;
}
.contact-aside {
  padding-block: 18px;
}
.contact-aside h2 {
  font-size: 29px;
}
.contact-aside p {
  font-size: 13px;
  margin: 20px 0;
}
.contact-aside ol {
  padding-left: 20px;
  font-size: 12px;
  color: var(--muted);
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 28px 0;
}
.contact-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.contact-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
}
.contact-form button {
  align-self: flex-start;
}
@media (max-width: 760px) {
  .contact-grid {
    grid-template-columns: 1fr;
    gap: 25px;
  }
  .contact-fields {
    grid-template-columns: 1fr;
  }
}
</style>
