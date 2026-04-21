<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Cài đặt MER Workspace</h1>
          <p class="mer-hero__subtitle">
            Quản lý cấu hình triển khai API-first, compatibility alias và tiêu chí cutover từ plugin cũ sang MER.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button type="primary" :icon="Check" @click="save">Lưu cấu hình</el-button>
        </div>
      </div>
    </section>

    <el-row :gutter="14">
      <el-col :lg="12" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header><strong>API & Security</strong></template>
          <el-form label-width="220px">
            <el-form-item label="API Base URL">
              <el-input v-model="settings.apiBase" />
            </el-form-item>
            <el-form-item label="Bật compatibility alias">
              <el-switch v-model="settings.enableAlias" />
            </el-form-item>
            <el-form-item label="Alias Sunset (tháng)">
              <el-input-number v-model="settings.aliasSunsetMonths" :min="3" :max="6" />
            </el-form-item>
            <el-form-item label="Token rotation days">
              <el-input-number v-model="settings.tokenRotationDays" :min="1" :max="90" />
            </el-form-item>
            <el-form-item label="Bắt buộc API Key app-to-app">
              <el-switch v-model="settings.requireApiKey" />
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>

      <el-col :lg="12" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header><strong>Cutover Gates</strong></template>
          <el-checkbox-group v-model="settings.cutoverChecklist">
            <el-checkbox label="parity_api_pass">Parity test API cũ vs MER adapter đã pass</el-checkbox>
            <el-checkbox label="e2e_checkout_pass">E2E guest cart -> checkout -> tracking pass</el-checkbox>
            <el-checkbox label="migration_idempotent">Migration chạy 2 lần không duplicate</el-checkbox>
            <el-checkbox label="alias_traffic_low">Tỉ lệ gọi alias cũ dưới ngưỡng</el-checkbox>
            <el-checkbox label="rollback_tested">Rollback plan đã kiểm thử</el-checkbox>
          </el-checkbox-group>

          <el-divider />

          <el-alert
            title="Khuyến nghị: chỉ disable plugin cũ khi mọi gate đã hoàn tất."
            type="info"
            :closable="false"
          />
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { Check } from '@element-plus/icons-vue'

const settings = reactive({
  apiBase: '/api/v1/mer',
  enableAlias: true,
  aliasSunsetMonths: 6,
  tokenRotationDays: 30,
  requireApiKey: true,
  cutoverChecklist: [] as string[],
})

const save = () => {
  ElMessage.success('Đã lưu cấu hình MER workspace')
}
</script>
