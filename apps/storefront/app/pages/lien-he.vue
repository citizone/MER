<script setup lang="ts">
useMerSeo({ title: "Liên hệ — MER Team", path: "/lien-he",
  description: "Liên hệ MER Team tại Sài Gòn: đặt lịch tư vấn hệ thống website, MER Tech, MER Market qua form hoặc Zalo 093.878.8091." });
const { submitContact } = useMerApi();
const form = reactive({ name: "", phone: "", email: "", subject: "Tư vấn hệ thống website", message: "", website: "" });
const sending = ref(false);
const done = ref("");
const error = ref("");
async function send() {
  if (form.website) return;
  if (!form.name.trim() || form.phone.replace(/\D/g, "").length < 9) {
    error.value = "Nhập họ tên và số điện thoại hợp lệ.";
    return;
  }
  sending.value = true; error.value = "";
  const res = await submitContact({ name: form.name.trim(), phone: form.phone.trim(),
    email: form.email.trim() || undefined, subject: form.subject,
    message: form.message.trim() });
  sending.value = false;
  if (res.ok) done.value = "Đã nhận yêu cầu. MER Team sẽ liên hệ lại qua điện thoại/Zalo.";
  else error.value = res.message;
}
</script>

<template>
  <h1>Liên hệ MER Team</h1>
  <p class="mer-muted">Ở Sài Gòn gặp trực tiếp được. Gửi form là vào hộp thư admin MER, hoặc nhắn nhanh qua Zalo 093.878.8091.</p>
  <p v-if="done" class="mer-card">{{ done }}</p>
  <form v-else class="mer-card mer-form" @submit.prevent="send">
    <input v-model="form.name" placeholder="Họ và tên" autocomplete="name">
    <input v-model="form.phone" placeholder="Số điện thoại / Zalo" inputmode="tel" autocomplete="tel">
    <input v-model="form.email" placeholder="Email (không bắt buộc)" type="email" autocomplete="email">
    <select v-model="form.subject">
      <option>Tư vấn hệ thống website</option>
      <option>MER Tech — linh kiện/laptop/điện thoại</option>
      <option>MER Market — ăn vặt/rao vặt</option>
      <option>Quản lý quán/POS/VietQR</option>
      <option>Khác</option>
    </select>
    <input v-model="form.message" placeholder="Nhu cầu của bạn (quy mô, số chi nhánh, thời gian...)">
    <input v-model="form.website" class="mer-honeypot" tabindex="-1" autocomplete="off">
    <p v-if="error" class="mer-error">{{ error }}</p>
    <button class="mer-btn" type="submit" :disabled="sending">
      {{ sending ? "Đang gửi..." : "Gửi yêu cầu" }}
    </button>
  </form>
</template>
