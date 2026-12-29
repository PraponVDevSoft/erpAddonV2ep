<script setup>
import { ref } from 'vue'

// columns: [{ prop, label, num?, format?, width?, fixed? }]
const props = defineProps({
  rows: { type: Array, required: true },
  columns: { type: Array, required: true },
  rowKey: { type: String, required: true },
  hitId: { type: [String, Number], default: null },
  emptyText: { type: String, default: 'ไม่มีรายการ' }
})

const table = ref(null)
const rowClass = ({ row }) => (row[props.rowKey] === props.hitId ? 'hit' : '')

defineExpose({
  scrollToHit: () =>
    table.value?.$el
      .querySelector('tr.hit')
      ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
})
</script>

<template>
  <el-table
    ref="table"
    :data="rows"
    :row-key="rowKey"
    :row-class-name="rowClass"
    :empty-text="emptyText"
    border
    class="line-table"
  >
    <el-table-column
      v-for="c in columns"
      :key="c.prop"
      :prop="c.prop"
      :label="c.label"
      :min-width="c.width ?? 110"
      :fixed="c.fixed ?? false"
      :align="c.num ? 'right' : 'left'"
    >
      <template #default="{ row }">{{ c.format ? c.format(row[c.prop]) : row[c.prop] }}</template>
    </el-table-column>
  </el-table>
</template>

<style scoped>
.line-table { --el-table-header-bg-color: var(--color-background-mute); --el-table-header-text-color: var(--color-heading); }
.line-table :deep(th .cell) { font-weight: 600; }
.line-table :deep(.is-right .cell) { font-variant-numeric: tabular-nums; }
/* แถวที่สแกนเจอล่าสุด (ชนะสี hover ของตาราง) */
.line-table :deep(tr.hit > td.el-table__cell) { background-color: #fff6d6 !important; }
.line-table :deep(tr.hit > td.el-table__cell:first-child) { box-shadow: inset 4px 0 0 var(--color-warning); }
</style>
