<script setup lang="ts">
interface TableColumn {
  key: string
  label: string
  width?: string
  align?: 'left' | 'center' | 'right'
}

defineProps<{
  title: string
  columns: TableColumn[]
  rows: Record<string, unknown>[]
  loading?: boolean
  emptyText?: string
}>()
</script>

<template>
  <section class="card">
    <h3>{{ title }}</h3>
    <p class="muted" v-if="loading">Đang tải dữ liệu...</p>

    <div class="table-wrap" v-if="!loading">
      <table>
        <thead>
          <tr>
            <th
              v-for="column in columns"
              :key="column.key"
              :style="{ width: column.width || 'auto', textAlign: column.align || 'left' }"
            >
              {{ column.label }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="rows.length === 0">
            <td :colspan="columns.length" class="empty-cell">{{ emptyText || 'Không có dữ liệu' }}</td>
          </tr>
          <tr v-for="(row, rowIndex) in rows" :key="String(row.id || rowIndex)">
            <td
              v-for="column in columns"
              :key="`${rowIndex}-${column.key}`"
              :style="{ textAlign: column.align || 'left' }"
            >
              <slot :name="`cell-${column.key}`" :row="row">
                {{ row[column.key] }}
              </slot>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.table-wrap {
  overflow: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  min-width: 720px;
}

th,
td {
  border-bottom: 1px solid var(--workspace-border);
  padding: 9px 8px;
  vertical-align: top;
  font-size: 14px;
}

th {
  background: #f8fafc;
  position: sticky;
  top: 0;
}

.empty-cell {
  text-align: center;
  color: var(--workspace-muted);
}
</style>
