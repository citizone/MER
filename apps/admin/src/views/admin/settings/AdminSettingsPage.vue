<script setup>
  import { reactive } from "vue";
  import { MainLayout as Layout, PageHeader } from "@senci/ui-admin-main";
  import { toast } from "vue-sonner";
  import { resolveApiBaseUrl } from "@/composables/useAdminDataApi.js";

  const STORAGE_KEY = "admin-main-global-settings";

  function resolveDefaultFrontendApiBase() {
    return resolveApiBaseUrl();
  }

  const settings = reactive({
    appTitle: "Senci Admin",
    defaultPerPage: 10,
    autoSearch: true,
    notificationLimit: 5,
    timezone: "Asia/Ho_Chi_Minh",
    frontendApiBase: resolveDefaultFrontendApiBase(),
  });

  function loadSettings() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (stored && typeof stored === "object") {
        Object.assign(settings, stored);
      }
    } catch {
      // bỏ qua khi dữ liệu local storage lỗi.
    }
  }

  function saveSettings() {
    const payload = {
      appTitle: settings.appTitle,
      defaultPerPage: Number(settings.defaultPerPage) || 10,
      autoSearch: Boolean(settings.autoSearch),
      notificationLimit: Math.max(1, Math.min(20, Number(settings.notificationLimit) || 5)),
      timezone: settings.timezone,
      frontendApiBase: settings.frontendApiBase,
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    toast.success("Đã lưu cài đặt admin thành công.");
  }

  loadSettings();
</script>

<template>
  <Layout>
    <PageHeader title="Cài đặt quản trị" pageTitle="Hệ thống" />

    <BRow class="g-3">
      <BCol cols="12">
        <BAlert variant="info" show class="mb-0">
          Cấu hình tại đây áp dụng cho trải nghiệm quản trị: tìm kiếm, thông báo, phân trang và liên kết frontend công
          khai.
        </BAlert>
      </BCol>

      <BCol cols="12">
        <BCard no-body>
          <BCardBody>
            <BTabs nav-class="nav-tabs-custom nav-success" content-class="pt-3">
              <BTab title="Hệ thống" active>
                <BRow class="g-3">
                  <BCol md="6">
                    <label class="form-label">Tiêu đề ứng dụng quản trị</label>
                    <BFormInput v-model="settings.appTitle" placeholder="Senci Admin" />
                  </BCol>

                  <BCol md="3">
                    <label class="form-label">Số dòng mỗi trang mặc định</label>
                    <BFormSelect v-model="settings.defaultPerPage">
                      <option :value="10">10</option>
                      <option :value="20">20</option>
                      <option :value="30">30</option>
                      <option :value="50">50</option>
                      <option :value="100">100</option>
                    </BFormSelect>
                  </BCol>

                  <BCol md="3">
                    <label class="form-label">Múi giờ</label>
                    <BFormInput v-model="settings.timezone" placeholder="Asia/Ho_Chi_Minh" />
                  </BCol>

                  <BCol md="4">
                    <label class="form-label">Tự động tìm kiếm</label>
                    <BFormSelect v-model="settings.autoSearch">
                      <option :value="true">Bật</option>
                      <option :value="false">Tắt</option>
                    </BFormSelect>
                  </BCol>

                  <BCol md="4">
                    <label class="form-label">Giới hạn thông báo</label>
                    <BFormInput v-model="settings.notificationLimit" type="number" min="1" max="20" />
                  </BCol>

                  <BCol md="4">
                    <label class="form-label">Đường dẫn API frontend</label>
                    <BFormInput v-model="settings.frontendApiBase" :placeholder="resolveDefaultFrontendApiBase()" />
                  </BCol>
                </BRow>
              </BTab>
            </BTabs>

            <div class="d-flex justify-content-end mt-4">
              <BButton variant="primary" @click="saveSettings">Lưu cài đặt</BButton>
            </div>
          </BCardBody>
        </BCard>
      </BCol>
    </BRow>
  </Layout>
</template>
