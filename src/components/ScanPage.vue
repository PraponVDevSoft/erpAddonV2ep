<script setup>
import { computed, defineAsyncComponent, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowDown, ArrowLeft, ArrowUp, Camera, EditPen, Search } from '@element-plus/icons-vue'
import PageHeader from './PageHeader.vue'
import LineTable from './LineTable.vue'
import ScanResult from './ScanResult.vue'
import { beepWarning } from '@/scanBeep.js'
import { statusText, statusType } from '@/format.js'
import { cameraButton } from '@/settings.js'
import { COMPACT, PHONE, TOUCH, useMediaQuery } from '@/useMediaQuery.js'

// โหลดเมื่อกดปุ่มกล้องครั้งแรกเท่านั้น คนที่ใช้เครื่องสแกนไม่ต้องโหลด
const CameraScanner = defineAsyncComponent(() => import('./CameraScanner.vue'))

// โครงกลางของหน้าสแกนทุกหน้า: รายการเอกสาร (ซ้าย) + รายละเอียด/ช่องสแกน/ตาราง (ขวา)
// จอเล็ก (มือถือ/แท็บเล็ตแนวตั้ง) แสดงทีละส่วน: เลือกเอกสาร -> หน้าสแกน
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
  countKey: { type: String, required: true }, // คอลัมน์ยอดสแกนใน line
  targetKey: { type: String, default: '' }, // คอลัมน์จำนวนที่ต้องครบ (ไม่มี = แสดงเฉพาะยอด)
  carton: { type: Boolean, default: true }, // เลือกสแกนแบบ Carton ได้หรือไม่
  autoFocus: { type: Boolean, default: true }, // โฟกัสช่องสแกนทันทีที่เปิดเอกสาร (จอสัมผัสโฟกัสเสมอ)
  notFoundText: { type: String, default: 'ค้นหา barcode ไม่เจอ' },
  beeps: { type: Number, default: 2 }
})

const q = ref('')
const rows = ref([])
const detail = ref(null)
const loadingList = ref(false)
const loadingDetail = ref(false)
const error = ref('')
const tab = ref('lines')

const compact = useMediaQuery(COMPACT)
const phone = useMediaQuery(PHONE)
const coarse = useMediaQuery(TOUCH)
const touch = computed(() => compact.value || coarse.value) // ใช้แผงสแกนแบบจอสัมผัส
const descColumns = computed(() => (phone.value ? 2 : props.headerColumns))
const showHeader = ref(false) // จอเล็กพับหัวเอกสารไว้

// เอกสารที่เปิดอยู่เก็บใน URL (?doc=) ปุ่มย้อนกลับของเครื่องจึงพากลับมาที่รายการได้
const route = useRoute()
const router = useRouter()
const docId = computed(() => route.query.doc ?? null)
const isOpen = (r) => String(r[props.idKey]) === docId.value
const showList = computed(() => !compact.value || !docId.value)
const showDetail = computed(() => !compact.value || !!docId.value)
let listScroll = 0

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

function select(r) {
  if (isOpen(r)) return load(docId.value) // แตะใบเดิม = โหลดใหม่
  listScroll = window.scrollY
  const to = { query: { doc: String(r[props.idKey]) } }
  return compact.value ? router.push(to) : router.replace(to)
}

function backToList() {
  // เปิดมาจากรายการ: ย้อนประวัติจริง / เปิดจากลิงก์ตรง: ไม่มีรายการให้ย้อน
  if (window.history.state?.back === route.path) router.back()
  else router.replace({ query: {} })
}

async function load(id) {
  error.value = ''
  detail.value = null
  hitId.value = null
  lastScan.value = null
  scanError.value = false
  cameraOpen.value = false
  showHeader.value = false
  if (touch.value) tab.value = 'lines' // จอสัมผัส: เปิดใบใหม่แล้วพร้อมสแกนทันที
  loadingDetail.value = !!id
  if (compact.value) nextTick(() => window.scrollTo(0, id ? 0 : listScroll))
  if (!id) return
  try {
    const data = await props.get(id)
    if (docId.value === id) detail.value = data // ผู้ใช้อาจเลือกใบอื่นไปแล้วระหว่างรอ
  } catch (e) {
    if (docId.value === id) error.value = e.message
  } finally {
    if (docId.value === id) {
      loadingDetail.value = false
      if (props.autoFocus || touch.value) focusScan()
    }
  }
}

// ---- scan barcode: เครื่องสแกนส่งข้อความเหมือนคีย์บอร์ดแล้วปิดท้ายด้วย Enter
//      ค้นหาในรายการที่โหลดมาแล้ว ไม่ query ฐานข้อมูลซ้ำ ----
const scanInputs = ref([]) // PC: ช่องสแกนแยกตามคอลัมน์
const touchInput = ref(null) // จอสัมผัส: ช่องเดียว เลือกคอลัมน์จาก activeField
const activeField = ref(props.scanFields[0].key)
const ready = ref(false) // ช่องสแกนโฟกัสอยู่ = รับข้อมูลจากเครื่องสแกนได้
// จอสัมผัส: ปิดแป้นพิมพ์บนจอไว้ (inputmode=none) เครื่องสแกนยังส่งข้อความเข้าช่องได้ตามปกติ
const keyboard = ref(false)
const lineTable = ref(null)
const okButton = ref(null)
const scanMode = ref('item') // 'item' = สแกนที่กล่องสินค้า, 'carton' = สแกนที่กล่องบรรจุ/Carton
const cartonQty = ref(10)
const scanValues = reactive(Object.fromEntries(props.scanFields.map((f) => [f.key, ''])))
const hitId = ref(null)
const lastScan = ref(null) // { code, qty, carton, count, target }
const scanError = ref(false)
const scanErrorText = ref('')

const cameraOpen = ref(false)
const cameraMode = computed(() => {
  const field = props.scanFields.find((f) => f.key === activeField.value).label
  if (!props.carton) return field
  return `${field} · ${scanMode.value === 'carton' ? `Carton ×${cartonQty.value ?? '-'}` : 'กล่องสินค้า'}`
})
function closeCamera() {
  cameraOpen.value = false
  focusScan() // กลับไปพร้อมรับเครื่องสแกนทันที
}

// ระหว่างเปิดกล้องไม่ดึงโฟกัสออกจากหน้าต่างกล้อง
const focusScan = () =>
  nextTick(() => !cameraOpen.value && (touch.value ? touchInput.value : scanInputs.value[0])?.focus())

async function toggleKeyboard() {
  keyboard.value = !keyboard.value
  touchInput.value?.blur() // ต้องโฟกัสใหม่ เบราว์เซอร์จึงจะเปิด/ปิดแป้นพิมพ์ตาม inputmode
  await focusScan()
}
// ในหน้าต่างกล้อง: หลังปิด popup ยังเห็นว่าครั้งล่าสุดไม่ถูกนับ
const scanErrorSummary = computed(() => (lastScan.value ? '' : scanErrorText.value))
const focusOk = () => okButton.value?.ref?.focus()

async function showScanError(text) {
  scanErrorText.value = text
  scanError.value = true
  beepWarning(props.beeps)
  await nextTick()
  focusOk()
}

function onScan(field) {
  const code = scanValues[field].trim()
  scanValues[field] = ''
  return submitCode(field, code)
}

// ทางเดียวที่บันทึกการสแกน ใช้ร่วมกันทั้งเครื่องสแกน พิมพ์เอง และกล้อง
async function submitCode(field, code) {
  if (scanError.value) return // ต้องปิด popup เตือนก่อนจึงสแกนต่อได้
  lastScan.value = null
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
    lastScan.value = {
      code: found.productvalue ?? found.ProductValue ?? code,
      qty,
      carton: isCarton,
      count: Number(found[props.countKey] ?? 0),
      target: props.targetKey && found[props.targetKey] != null ? Number(found[props.targetKey]) : null
    }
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
watch(docId, load, { immediate: true })
</script>

<template>
  <main class="page">
    <PageHeader v-if="showList" :title="title" :breadcrumb="group ? [group] : []" />

    <div v-if="compact && docId" class="doc-bar">
      <el-button :icon="ArrowLeft" aria-label="กลับไปรายการ" @click="backToList" />
      <div class="doc-bar-text">
        <div class="muted">{{ title }}</div>
        <strong v-if="detail">{{ detail.header.documentno }}</strong>
      </div>
      <el-button
        v-if="detail"
        :icon="showHeader ? ArrowUp : ArrowDown"
        :aria-expanded="showHeader"
        @click="showHeader = !showHeader"
      >
        รายละเอียด
      </el-button>
    </div>

    <!-- จอสัมผัสที่เปิดเอกสารอยู่ แสดง error ในแผงสแกนที่ตรึงไว้แทน -->
    <el-alert v-if="error && !(touch && detail)" :title="error" type="error" show-icon :closable="false" class="error" />

    <div class="grid">
      <el-card v-show="showList" shadow="never">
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
            :class="{ active: isOpen(r) }"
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

      <el-card
        v-show="showDetail"
        v-loading="loadingDetail"
        shadow="never"
        class="detail"
        :class="{ touch }"
      >
        <el-empty v-if="!detail" :description="loadingDetail ? 'กำลังโหลด…' : selectHint" />
        <template v-else>
          <el-descriptions
            v-if="!compact || showHeader"
            :column="descColumns"
            direction="vertical"
            border
            size="small"
          >
            <el-descriptions-item
              v-for="f in headerFields"
              :key="f.label"
              :label="f.label"
              :span="Math.min(f.span ?? 1, descColumns)"
            >
              {{ f.value(detail.header) || '-' }}
            </el-descriptions-item>
          </el-descriptions>

          <div v-if="touch" v-show="tab === 'lines'" class="scan-panel">
            <div v-if="carton || scanFields.length > 1" class="scan-options">
              <el-select
                v-if="scanFields.length > 1"
                v-model="activeField"
                aria-label="ค้นหาจาก"
                class="field-select"
                @change="focusScan"
              >
                <el-option v-for="f in scanFields" :key="f.key" :value="f.key" :label="f.label" />
              </el-select>
              <template v-if="carton">
                <el-radio-group v-model="scanMode" size="large" @change="focusScan">
                  <el-radio-button value="item">กล่องสินค้า</el-radio-button>
                  <el-radio-button value="carton">Carton</el-radio-button>
                </el-radio-group>
                <el-input-number
                  v-if="scanMode === 'carton'"
                  v-model="cartonQty"
                  :min="1"
                  :precision="0"
                  controls-position="right"
                  aria-label="จำนวนต่อ Carton"
                  class="carton-qty"
                />
              </template>
            </div>
            <form class="scan-row" @submit.prevent="onScan(activeField)">
              <el-input
                id="scan-input-0"
                ref="touchInput"
                v-model="scanValues[activeField]"
                size="large"
                autocomplete="off"
                autocapitalize="off"
                enterkeyhint="search"
                aria-label="ช่องสแกนบาร์โค้ด"
                :inputmode="keyboard ? 'text' : 'none'"
                :placeholder="ready ? 'พร้อมสแกน…' : 'แตะที่นี่เพื่อเริ่มสแกน'"
                @focus="ready = true"
                @blur="ready = false"
              />
              <el-button
                size="large"
                :type="keyboard ? 'primary' : 'default'"
                :icon="EditPen"
                :aria-pressed="keyboard"
                aria-label="พิมพ์รหัสเอง"
                @click="toggleKeyboard"
              />
              <el-button
                v-if="cameraButton"
                size="large"
                :icon="Camera"
                aria-label="สแกนด้วยกล้อง"
                @click="cameraOpen = true"
              />
            </form>
            <ScanResult :result="lastScan" :error="error" />
          </div>

          <div v-else v-show="tab === 'lines'" class="scan">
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
            <el-text v-if="lastScan" type="success" class="scan-ok">
              พบ {{ lastScan.code }} · {{ lastScan.carton ? 'Carton' : 'กล่องสินค้า' }} (+{{ lastScan.qty }})
            </el-text>
          </div>

          <el-tabs v-model="tab" class="tabs">
            <el-tab-pane :label="`${linesTitle} (${detail.lines.length})`" name="lines">
              <LineTable
                ref="lineTable"
                :rows="detail.lines"
                :columns="columns"
                :row-key="lineKey"
                :hit-id="hitId"
                :cards="phone"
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
                :cards="phone"
              />
            </el-tab-pane>
          </el-tabs>
        </template>
      </el-card>
    </div>

    <CameraScanner
      v-if="cameraOpen"
      :mode="cameraMode"
      :scan="(code) => submitCode(activeField, code.trim())"
      @close="closeCamera"
    >
      <ScanResult :result="lastScan" :error="error || scanErrorSummary" />
    </CameraScanner>

    <!-- ไม่ปิดเมื่อคลิกนอกกล่อง: ผู้ใช้ต้องกดตกลง (Enter) หรือ Esc เพื่อรับทราบ -->
    <el-dialog
      v-model="scanError"
      title="แจ้งเตือนการสแกน"
      width="min(420px, 90vw)"
      align-center
      :close-on-click-modal="false"
      @opened="focusOk"
      @close="focusScan"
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
.scan-panel .scan-row { gap: 0.5rem; }
.scan-panel .scan-row .el-button { flex: none; width: 52px; margin-left: 0; }
.scan-row label { flex: 0 0 11rem; font-weight: 600; color: var(--color-heading); }
.scan-ok { align-self: flex-start; }
.scan-err-msg { text-align: center; font-size: 1.25rem; font-weight: 600; color: var(--color-danger); }
.tabs { margin-top: 1rem; }

.doc-bar { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.75rem; }
.doc-bar-text { flex: 1; min-width: 0; line-height: 1.35; }
.doc-bar-text strong { font-size: 1.15rem; }

/* แผงสแกนของจอสัมผัส: ตรึงไว้บนสุดระหว่างเลื่อนดูรายการ
   (el-card และ el-card__body ตั้ง overflow ไว้ ต้องคืนเป็น visible ไม่งั้น sticky ไม่ทำงาน) */
.detail.touch,
.detail.touch > :deep(.el-card__body) { overflow: visible; }
.scan-panel {
  position: sticky; top: 0; z-index: 10; display: flex; flex-direction: column; gap: 0.6rem;
  margin: 0 calc(var(--card-padding) * -1); padding: 0.75rem var(--card-padding);
  background: var(--color-background-soft); border-bottom: 1px solid var(--color-border);
  border-radius: var(--radius-card) var(--radius-card) 0 0;
}
.scan-options { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.field-select { flex: 1 1 9rem; }
.carton-qty { flex: 1 1 90px; max-width: 140px; }
.scan-panel .el-input { flex: 1; min-width: 0; }

@media (max-width: 1023px) {
  .page { padding: 1rem; }
  .grid { grid-template-columns: minmax(0, 1fr); }
  .docs { max-height: none; }
}
</style>
