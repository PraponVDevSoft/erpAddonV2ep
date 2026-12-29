<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { Search } from '@element-plus/icons-vue'
import PageHeader from './PageHeader.vue'
import LineTable from './LineTable.vue'
import { beepWarning } from '@/scanBeep.js'
import { statusText, statusType } from '@/format.js'
import { useMediaQuery } from '@/useMediaQuery.js'

// โครงกลางของหน้าสแกนทุกหน้า: รายการเอกสาร (ซ้าย) + รายละเอียด/ช่องสแกน/ตาราง (ขวา)
// แต่ละหน้าใน views/ ส่งเฉพาะส่วนที่ต่างกันเข้ามาเป็น props
const props = defineProps({
  title: { type: String, required: true },
  group: { type: String, default: '' },
  searchPlaceholder: { type: String, default: 'ค้นหา' },
  selectHint: { type: String, required: true },

  list: { type: Function, required: true }, // (q) => { rows }
  get: { type: Function, required: true }, // (id) => { header, lines, ... }
  idKey: { type: String, required: true },
  subtitle: { type: Function, required: true }, // (row) => ข้อความบรรทัดที่สองในรายการ

  headerFields: { type: Array, required: true }, // [{ label, value: (header) => ข้อความ, span? }]
  headerColumns: { type: Number, default: 3 },

  linesTitle: { type: String, required: true },
  lineKey: { type: String, required: true },
  columns: { type: Array, required: true }, // ดู LineTable
  // แท็บเพิ่มที่อ่านอย่างเดียว: { label, rows: (detail) => [], rowKey, columns, emptyText: (detail) => '' }
  extraTab: { type: Object, default: null },

  scanFields: { type: Array, required: true }, // [{ key: คอลัมน์ที่ใช้ค้นหา, label, placeholder }]
  scan: { type: Function, required: true }, // (line, qty) => บันทึกและอัปเดตจำนวนใน line
  carton: { type: Boolean, default: true }, // เลือกสแกนแบบ Carton ได้หรือไม่
  autoFocus: { type: Boolean, default: true }, // โฟกัสช่องสแกนทันทีที่เปิดเอกสาร
  notFoundText: { type: String, default: 'ค้นหา barcode ไม่เจอ' },
  beeps: { type: Number, default: 2 }
})

const q = ref('')
const rows = ref([])
const selected = ref(null)
const detail = ref(null)
const loadingList = ref(false)
const loadingDetail = ref(false)
const error = ref('')
const tab = ref('lines')

const narrow = useMediaQuery('(max-width: 700px)')
const descColumns = computed(() => (narrow.value ? 1 : props.headerColumns))

async function search() {
  error.value = ''
  loadingList.value = true
  try {
    rows.value = (await props.list(q.value.trim())).rows
  } catch (e) {
    error.value = e.message
  } finally {
    loadingList.value = false
  }
}

async function select(r) {
  const id = r[props.idKey]
  selected.value = id
  error.value = ''
  detail.value = null
  hitId.value = null
  lastScan.value = ''
  scanError.value = false
  loadingDetail.value = true
  try {
    const data = await props.get(id)
    if (selected.value === id) detail.value = data // ผู้ใช้อาจเลือกใบอื่นไปแล้วระหว่างรอ
  } catch (e) {
    if (selected.value === id) error.value = e.message
  } finally {
    if (selected.value === id) {
      loadingDetail.value = false
      if (props.autoFocus) focusScan()
    }
  }
}

// ---- scan barcode: เครื่องสแกนส่งข้อความเหมือนคีย์บอร์ดแล้วปิดท้ายด้วย Enter
//      ค้นหาในรายการที่โหลดมาแล้ว ไม่ query ฐานข้อมูลซ้ำ ----
const scanInputs = ref([])
const lineTable = ref(null)
const okButton = ref(null)
const scanMode = ref('item') // 'item' = สแกนที่กล่องสินค้า, 'carton' = สแกนที่กล่องบรรจุ/Carton
const cartonQty = ref(10)
const scanValues = reactive(Object.fromEntries(props.scanFields.map((f) => [f.key, ''])))
const hitId = ref(null)
const lastScan = ref('')
const scanError = ref(false)
const scanErrorText = ref('')

const focusScan = () => nextTick(() => scanInputs.value[0]?.focus())
const focusOk = () => okButton.value?.ref?.focus()

async function showScanError(text) {
  scanErrorText.value = text
  scanError.value = true
  beepWarning(props.beeps)
  await nextTick()
  focusOk()
}

async function onScan(field) {
  const code = scanValues[field].trim()
  scanValues[field] = ''
  if (scanError.value) return // ต้องปิด popup เตือนก่อนจึงสแกนต่อได้
  lastScan.value = ''
  if (!code || !detail.value) return

  // จำนวนต่อการสแกน 1 ครั้ง: กล่องสินค้า = 1, Carton = ตัวเลขที่กรอก
  const isCarton = props.carton && scanMode.value === 'carton'
  const qty = isCarton ? Number(cartonQty.value) : 1
  if (!Number.isInteger(qty) || qty < 1) {
    error.value = 'กรุณากรอกจำนวนต่อ Carton เป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป'
    focusScan()
    return
  }
  error.value = ''

  const found = detail.value.lines.find(
    (l) => String(l[field] ?? '').trim().toUpperCase() === code.toUpperCase()
  )
  if (!found) {
    hitId.value = null
    await showScanError(props.notFoundText)
    return
  }

  hitId.value = found[props.lineKey]
  try {
    // บวกจำนวนที่ฐานข้อมูล แล้วใช้ค่าที่ส่งกลับมาแสดง
    await props.scan(found, qty)
    lastScan.value = `พบ ${found.productvalue ?? code} · ${isCarton ? 'Carton' : 'กล่องสินค้า'} (+${qty})`
  } catch (e) {
    // 409 = server ไม่บวกให้ เช่น สแกนเกินจำนวนที่จัดส่ง: แสดง popup + เสียงเตือน
    if (e.status === 409) await showScanError(e.message)
    else error.value = `บันทึกการสแกนไม่สำเร็จ: ${e.message}`
  }
  await nextTick()
  lineTable.value?.scrollToHit()
  if (!scanError.value) focusScan()
}

onMounted(search)
</script>

<template>
  <main class="page">
    <PageHeader :title="title" :breadcrumb="group ? [group] : []" />

    <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" class="error" />

    <div class="grid">
      <el-card shadow="never">
        <form class="search" @submit.prevent="search">
          <el-input v-model="q" :placeholder="searchPlaceholder" clearable />
          <el-button type="primary" native-type="submit" :icon="Search">ค้นหา</el-button>
        </form>
        <div v-loading="loadingList" class="docs">
          <el-empty v-if="!loadingList && !rows.length" description="ไม่พบข้อมูล" :image-size="80" />
          <button
            v-for="r in rows"
            :key="r[idKey]"
            type="button"
            class="doc"
            :class="{ active: r[idKey] === selected }"
            @click="select(r)"
          >
            <span class="doc-top">
              <strong>{{ r.documentno }}</strong>
              <el-tag :type="statusType(r.docstatus)" size="small" round>
                {{ statusText(r.docstatus) }}
              </el-tag>
            </span>
            <span class="muted">{{ subtitle(r) }}</span>
          </button>
        </div>
      </el-card>

      <el-card v-loading="loadingDetail" shadow="never" class="detail">
        <el-empty v-if="!detail" :description="loadingDetail ? 'กำลังโหลด…' : selectHint" />
        <template v-else>
          <el-descriptions :column="descColumns" direction="vertical" border size="small">
            <el-descriptions-item
              v-for="f in headerFields"
              :key="f.label"
              :label="f.label"
              :span="narrow ? 1 : (f.span ?? 1)"
            >
              {{ f.value(detail.header) || '-' }}
            </el-descriptions-item>
          </el-descriptions>

          <div v-show="tab === 'lines'" class="scan">
            <div v-if="carton" class="modes">
              <strong>รูปแบบการสแกน</strong>
              <el-radio-group v-model="scanMode" @change="focusScan">
                <el-radio value="item">ที่กล่องสินค้า</el-radio>
                <el-radio value="carton">ที่กล่องบรรจุ/Carton</el-radio>
              </el-radio-group>
              <label class="qty">
                จำนวนต่อ Carton
                <el-input-number
                  v-model="cartonQty"
                  :min="1"
                  :precision="0"
                  controls-position="right"
                  :disabled="scanMode !== 'carton'"
                />
              </label>
            </div>

            <form
              v-for="(f, i) in scanFields"
              :key="f.key"
              class="scan-row"
              @submit.prevent="onScan(f.key)"
            >
              <label :for="`scan-input-${i}`">{{ f.label }}</label>
              <el-input
                :id="`scan-input-${i}`"
                ref="scanInputs"
                v-model="scanValues[f.key]"
                size="large"
                autocomplete="off"
                :placeholder="f.placeholder"
              />
            </form>
            <el-text v-if="lastScan" type="success" class="scan-ok">{{ lastScan }}</el-text>
          </div>

          <el-tabs v-model="tab" class="tabs">
            <el-tab-pane :label="`${linesTitle} (${detail.lines.length})`" name="lines">
              <LineTable
                ref="lineTable"
                :rows="detail.lines"
                :columns="columns"
                :row-key="lineKey"
                :hit-id="hitId"
              />
            </el-tab-pane>
            <el-tab-pane
              v-if="extraTab"
              :label="`${extraTab.label} (${extraTab.rows(detail).length})`"
              name="extra"
            >
              <LineTable
                :rows="extraTab.rows(detail)"
                :columns="extraTab.columns"
                :row-key="extraTab.rowKey"
                :empty-text="extraTab.emptyText(detail)"
              />
            </el-tab-pane>
          </el-tabs>
        </template>
      </el-card>
    </div>

    <!-- ไม่ปิดเมื่อคลิกนอกกล่อง: ผู้ใช้ต้องกดตกลง (Enter) หรือ Esc เพื่อรับทราบ -->
    <el-dialog
      v-model="scanError"
      title="แจ้งเตือนการสแกน"
      width="min(420px, 90vw)"
      align-center
      :close-on-click-modal="false"
      @opened="focusOk"
      @closed="focusScan"
    >
      <p class="scan-err-msg" role="alert">{{ scanErrorText }}</p>
      <template #footer>
        <el-button ref="okButton" type="danger" size="large" @click="scanError = false">
          ตกลง
        </el-button>
      </template>
    </el-dialog>
  </main>
</template>

<style scoped>
.error { margin-bottom: 0.75rem; }
.grid { display: grid; grid-template-columns: 340px minmax(0, 1fr); gap: 1rem; align-items: start; }
.muted { color: var(--color-text-muted); font-size: 0.9rem; }

.search { display: flex; gap: 0.5rem; margin-bottom: 0.75rem; }
.docs { min-height: 8rem; max-height: calc(100vh - 15rem); overflow-y: auto; }
.doc {
  display: block; width: 100%; padding: 0.6rem 0.7rem; font: inherit; text-align: left; color: inherit;
  cursor: pointer; background: none; border: 1px solid transparent; border-radius: var(--radius);
}
.doc:hover { background: var(--color-background); }
.doc.active { background: var(--color-primary-soft); border-color: var(--color-primary); }
.doc-top { display: flex; justify-content: space-between; align-items: center; }

.scan { display: flex; flex-direction: column; gap: 0.6rem; margin-top: 1.25rem; }
.modes { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1.5rem; }
.qty { display: flex; align-items: center; gap: 0.5rem; }
.qty .el-input-number { width: 120px; }
.scan-row { display: flex; align-items: center; gap: 0.75rem; }
.scan-row label { flex: 0 0 11rem; font-weight: 600; color: var(--color-heading); }
.scan-ok { align-self: flex-start; }
.scan-err-msg { text-align: center; font-size: 1.25rem; font-weight: 600; color: var(--color-danger); }
.tabs { margin-top: 1rem; }

@media (max-width: 1023px) {
  .grid { grid-template-columns: minmax(0, 1fr); }
  .docs { max-height: 16rem; }
}
@media (max-width: 700px) {
  .scan-row { flex-direction: column; align-items: stretch; gap: 0.25rem; }
  .scan-row label { flex: none; }
}
</style>
