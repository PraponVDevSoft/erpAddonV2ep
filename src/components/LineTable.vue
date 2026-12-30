<script setup>
import { computed, ref } from 'vue'

// columns: [{ prop, label, num?, format?, width?, fixed?, role? }]
// role ใช้เฉพาะตอนแสดงเป็นการ์ด: code = รหัส, name = ชื่อ, count = ยอดสแกน, target = จำนวนที่ต้องครบ
const props = defineProps({
  rows: { type: Array, required: true },
  columns: { type: Array, required: true },
  rowKey: { type: String, required: true },
  hitId: { type: [String, Number], default: null },
  emptyText: { type: String, default: 'ไม่มีรายการ' },
  cards: { type: Boolean, default: false } // มือถือ: การ์ดแทนตารางที่ต้องเลื่อนซ้ายขวา
})

const root = ref(null)
const rowClass = ({ row }) => (row[props.rowKey] === props.hitId ? 'hit' : '')
const text = (c, row) => (c?.format ? c.format(row[c.prop]) : row[c?.prop])

const role = computed(() =>
  Object.fromEntries(props.columns.filter((c) => c.role).map((c) => [c.role, c]))
)
const plain = computed(() => props.columns.filter((c) => !c.role))
const facts = (row) => plain.value.filter((c) => ![null, undefined, ''].includes(row[c.prop]))

defineExpose({
  scrollToHit: () =>
    root.value?.querySelector('.hit')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
})
</script>

<template>
  <div ref="root">
    <template v-if="cards">
      <el-empty v-if="!rows.length" :description="emptyText" :image-size="80" />
      <ul v-else class="cards">
        <li v-for="row in rows" :key="row[rowKey]" class="line-card" :class="rowClass({ row })">
          <div class="top">
            <div class="product">
              <strong>{{ text(role.code, row) }}</strong>
              <div>{{ text(role.name, row) }}</div>
            </div>
            <div v-if="role.count" class="count">
              <strong>{{ text(role.count, row) || 0 }}</strong>
              <span v-if="role.target"> / {{ text(role.target, row) }}</span>
              <div class="count-label">{{ role.count.label }}</div>
            </div>
          </div>
          <dl>
            <div v-for="c in facts(row)" :key="c.prop">
              <dt>{{ c.label }}</dt>
              <dd>{{ text(c, row) }}</dd>
            </div>
          </dl>
        </li>
      </ul>
    </template>

    <el-table
      v-else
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
        <template #default="{ row }">{{ text(c, row) }}</template>
      </el-table-column>
    </el-table>
  </div>
</template>

<style scoped>
.line-table { --el-table-header-bg-color: var(--color-background-mute); --el-table-header-text-color: var(--color-heading); }
.line-table :deep(th .cell) { font-weight: 600; }
.line-table :deep(.is-right .cell) { font-variant-numeric: tabular-nums; }
/* แถวที่สแกนเจอล่าสุด (ชนะสี hover ของตาราง) */
.line-table :deep(tr.hit > td.el-table__cell) { background-color: var(--color-hit) !important; }
.line-table :deep(tr.hit > td.el-table__cell:first-child) { box-shadow: inset 4px 0 0 var(--color-warning); }

.cards { display: flex; flex-direction: column; gap: 0.6rem; padding: 0; list-style: none; }
.line-card { padding: 0.75rem; border: 1px solid var(--color-border); border-radius: var(--radius); }
.line-card.hit { background: var(--color-hit); border-color: var(--color-warning); box-shadow: inset 4px 0 0 var(--color-warning); }
.top { display: flex; justify-content: space-between; gap: 0.75rem; }
.product { min-width: 0; overflow-wrap: anywhere; }
.count { flex: none; text-align: right; font-variant-numeric: tabular-nums; }
.count strong { font-size: 1.5rem; line-height: 1.2; }
.count-label { font-size: 0.8rem; color: var(--color-text-muted); }
dl { display: flex; flex-wrap: wrap; gap: 0.15rem 1rem; margin-top: 0.4rem; font-size: 0.85rem; }
dl > div { display: flex; gap: 0.35rem; }
dt { color: var(--color-text-muted); }
dd { margin: 0; overflow-wrap: anywhere; }
</style>
