<script setup>
import { nextTick, onMounted, ref } from 'vue'
import { getMo, listMo, scanLine } from '@/api.js'
import { beepWarning } from '@/scanBeep.js'

// หน้าเดียวใช้ร่วมกันหลายเมนู: ต่างกันที่หัวข้อ และคอลัมน์ที่นับตอนสแกน
//   counter = 1 -> qtycount1 (SM-Scan), counter = 2 -> qtycount2 (IP-Scan)
const props = defineProps({
  title: { type: String, required: true },
  group: { type: String, default: '' },
  counter: { type: Number, required: true, validator: (v) => v === 1 || v === 2 }
})

const q = ref('')
const orders = ref([])
const selected = ref(null)
const detail = ref(null)
const loadingList = ref(false)
const loadingDetail = ref(false)
const error = ref('')

const fmt = (n, d = 2) =>
  n == null ? '' : Number(n).toLocaleString('th-TH', { maximumFractionDigits: d })
const fmtDate = (s) => (s ? new Date(s).toLocaleDateString('th-TH') : '')
const statusText = { DR: 'Drafted', CO: 'Completed', IP: 'In Progress', CL: 'Closed' }

async function search() {
  error.value = ''
  loadingList.value = true
  try {
    orders.value = (await listMo(q.value.trim())).rows
  } catch (e) {
    error.value = e.message
  } finally {
    loadingList.value = false
  }
}

// ---- scan barcode (Code 128A: เครื่องสแกนส่งข้อความเหมือนคีย์บอร์ดแล้วปิดท้ายด้วย Enter) ----
const scanInput = ref(null)
const okButton = ref(null)
const scanValue = ref('')
const hitId = ref(null)
const scanError = ref(false)
const ERROR_MESSAGE = 'Barcode ผิดพลาดกรุณาตรวจสอบ'

const focusScan = () => nextTick(() => scanInput.value?.focus())

async function onScan() {
  const code = scanValue.value.trim()
  scanValue.value = ''
  if (!code || !detail.value) return
  const found = detail.value.lines.find(
    (l) => String(l.ProductValue ?? '').trim().toUpperCase() === code.toUpperCase()
  )
  if (found) {
    hitId.value = found.pp_order_bomline_id
    try {
      // บวก qtycount2 ที่ฐานข้อมูล แล้วใช้ค่าที่ส่งกลับมาแสดง
      const res = await scanLine(found.pp_order_bomline_id, props.counter)
      found[`qtycount${props.counter}`] = res.qtycount
      error.value = ''
    } catch (e) {
      error.value = `บันทึกการสแกนไม่สำเร็จ: ${e.message}`
    }
    await nextTick()
    document
      .getElementById(`line-${found.pp_order_bomline_id}`)
      ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    focusScan()
  } else {
    hitId.value = null
    scanError.value = true
    beepWarning()
    await nextTick()
    okButton.value?.focus()
  }
}

function closeScanError() {
  scanError.value = false
  focusScan()
}

async function select(o) {
  selected.value = o.pp_order_id
  error.value = ''
  detail.value = null
  hitId.value = null
  scanError.value = false
  loadingDetail.value = true
  try {
    detail.value = await getMo(o.pp_order_id)
  } catch (e) {
    error.value = e.message
  } finally {
    loadingDetail.value = false
    focusScan()
  }
}

onMounted(search)
</script>

<template>
  <main class="page">
    <p v-if="group" class="breadcrumb">{{ group }}</p>
    <h1>{{ title }}</h1>

    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <div class="grid">
      <section class="card list">
        <form class="search" @submit.prevent="search">
          <input v-model="q" placeholder="ค้นหา เลขที่ MO / รหัสสินค้า / Lot" />
          <button type="submit">ค้นหา</button>
        </form>
        <p v-if="loadingList" class="muted">กำลังโหลด…</p>
        <p v-else-if="!orders.length" class="muted">ไม่พบข้อมูล</p>
        <ul>
          <li
            v-for="o in orders"
            :key="o.pp_order_id"
            :class="{ active: o.pp_order_id === selected }"
            @click="select(o)"
          >
            <div class="row1">
              <strong>{{ o.documentno }}</strong>
              <span class="badge" :data-s="o.docstatus">{{
                statusText[o.docstatus] ?? o.docstatus
              }}</span>
            </div>
            <div class="muted">{{ o.ProductCode }} · Lot {{ o.lot || '-' }}</div>
          </li>
        </ul>
      </section>

      <section class="card detail">
        <p v-if="loadingDetail" class="muted">กำลังโหลด…</p>
        <p v-else-if="!detail" class="muted">เลือกใบสั่งผลิตทางซ้ายเพื่อดูรายละเอียด</p>
        <template v-else>
          <dl class="header">
            <!-- แถว 1 -->
            <div><dt>เลขที่ MO</dt><dd>{{ detail.header.documentno }}</dd></div>
            <div><dt>วันที่สั่ง</dt><dd>{{ fmtDate(detail.header.dateordered) }}</dd></div>
            <div><dt>กำหนดส่ง</dt><dd>{{ fmtDate(detail.header.datepromised) }}</dd></div>
            <!-- แถว 2 -->
            <div><dt>รหัสสินค้า</dt><dd>{{ detail.header.ProductCode }}</dd></div>
            <div><dt>ชื่อสินค้า</dt><dd>{{ detail.header.PoductName }}</dd></div>
            <div><dt>Lot</dt><dd>{{ detail.header.lot || '-' }}</dd></div>
            <!-- แถว 3 -->
            <div><dt>BOM</dt><dd>{{ detail.header.BomValue }}</dd></div>
            <div><dt>BOM Name</dt><dd>{{ detail.header.BomName }}</dd></div>
            <div class="spacer" aria-hidden="true"></div>
            <!-- แถว 4 -->
            <div><dt>Planner</dt><dd>{{ detail.header.PlannerName }}</dd></div>
            <div><dt>จำนวนที่สั่ง</dt><dd>{{ fmt(detail.header.qtyentered) }}</dd></div>
            <div>
              <dt>สถานะ</dt>
              <dd>{{ statusText[detail.header.docstatus] ?? detail.header.docstatus }}</dd>
            </div>
          </dl>

          <form class="scan" @submit.prevent="onScan">
            <label for="scan-input">Scan Barcode</label>
            <input
              id="scan-input"
              ref="scanInput"
              v-model="scanValue"
              autocomplete="off"
              placeholder="สแกนบาร์โค้ด (Code 128A) เพื่อค้นหารหัสสินค้า"
            />
          </form>

          <h2>รายการวัตถุดิบ ({{ detail.lines.length }})</h2>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Line</th>
                  <th>รหัส</th>
                  <th>ชื่อ</th>
                  <th class="num">จำนวน/BOM</th>
                  <th class="num">จำนวน</th>
                  <th class="num">SM-Scan</th>
                  <th class="num">IP-Scan</th>
                  <th>หน่วย</th>
                  <th>แผนก</th>
                  <th>รายละเอียด</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!detail.lines.length">
                  <td colspan="10" class="muted">ไม่มีรายการ</td>
                </tr>
                <tr
                  v-for="l in detail.lines"
                  :id="`line-${l.pp_order_bomline_id}`"
                  :key="l.pp_order_bomline_id"
                  :class="{ hit: l.pp_order_bomline_id === hitId }"
                >
                  <td>{{ fmt(l.line, 0) }}</td>
                  <td>{{ l.ProductValue }}</td>
                  <td>{{ l.ProductName }}</td>
                  <td class="num">{{ fmt(l.qtybom, 4) }}</td>
                  <td class="num">{{ fmt(l.qtyentered) }}</td>
                  <td class="num">{{ fmt(l.qtycount1) }}</td>
                  <td class="num">{{ fmt(l.qtycount2) }}</td>
                  <td>{{ l.UnitName }}</td>
                  <td>{{ l.bom_assembly }}</td>
                  <td>{{ l.description }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </section>
    </div>

    <div v-if="scanError" class="backdrop" @keydown.esc="closeScanError">
      <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="scan-err-msg">
        <p id="scan-err-msg">{{ ERROR_MESSAGE }}</p>
        <button ref="okButton" type="button" @click="closeScanError">ตกลง</button>
      </div>
    </div>
  </main>
</template>

<style scoped>
.breadcrumb { color: var(--color-text-muted); font-size: 0.85rem; }
h1 { margin: 0.25rem 0 1rem; font-size: 1.5rem; }
h2 { margin: 1.25rem 0 0.5rem; font-size: 1.05rem; }
.grid { display: grid; grid-template-columns: 340px minmax(0, 1fr); gap: 1rem; align-items: start; }
.card { background: var(--color-background-soft); border: 1px solid var(--color-border); border-radius: 12px; box-shadow: var(--shadow-sm); padding: 1rem; }
.muted { color: var(--color-text-muted); font-size: 0.9rem; }
.error { color: var(--color-danger); margin-bottom: 0.75rem; }

.search { display: flex; gap: 0.5rem; margin-bottom: 0.75rem; }
.search input { flex: 1; min-width: 0; padding: 8px 10px; }
button { cursor: pointer; padding: 6px 14px; color: #fff; background: var(--color-primary); border: 0; border-radius: var(--radius); }
button:hover { background: var(--color-primary-hover); }

.list ul { list-style: none; padding: 0; max-height: calc(100vh - 14rem); overflow-y: auto; }
.list li { padding: 0.6rem 0.7rem; border-radius: var(--radius); cursor: pointer; border: 1px solid transparent; }
.list li:hover { background: var(--color-background); }
.list li.active { background: var(--color-primary-soft); border-color: var(--color-primary); }
.row1 { display: flex; justify-content: space-between; align-items: center; }

.badge { font-size: 0.75rem; padding: 1px 8px; border-radius: 999px; background: var(--color-background-mute); color: var(--color-text); }
.badge[data-s='CO'] { background: #dcf5ea; color: var(--color-success); }
.badge[data-s='DR'] { background: #fdf0d8; color: var(--color-warning); }

.header { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.9rem 1.25rem; }
.header dt { font-size: 0.8rem; color: var(--color-text-muted); }
.header dd { margin: 0; color: var(--color-heading); overflow-wrap: anywhere; }
.scan { display: flex; align-items: center; gap: 0.75rem; margin-top: 1.25rem; padding-top: 1rem; border-top: 1px solid var(--color-border); }
.scan label { font-weight: 600; color: var(--color-heading); white-space: nowrap; }
.scan input { flex: 1; min-width: 0; padding: 10px 12px; font-size: 1.05rem; }

tbody tr.hit, tbody tr.hit:hover { background: #fff6d6; box-shadow: inset 4px 0 0 var(--color-warning); }

.backdrop { position: fixed; inset: 0; z-index: 100; display: flex; align-items: center; justify-content: center; background: rgba(15, 35, 66, 0.55); }
.dialog { min-width: 320px; max-width: 90vw; padding: 1.75rem 2rem; text-align: center; background: #fff; border-top: 6px solid var(--color-danger); border-radius: 12px; box-shadow: var(--shadow-md); }
.dialog p { margin-bottom: 1.25rem; font-size: 1.25rem; font-weight: 600; color: var(--color-danger); }
.dialog button { min-width: 100px; padding: 8px 20px; }

@media (max-width: 700px) {
  .header { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .header .spacer { display: none; }
}

.table-wrap { overflow-x: auto; border: 1px solid var(--color-border); border-radius: var(--radius); }
table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
th, td { padding: 8px 10px; text-align: left; border-bottom: 1px solid var(--color-border); }
thead th { background: var(--color-background-mute); color: var(--color-heading); font-weight: 600; white-space: nowrap; }
tbody tr:last-child td { border-bottom: 0; }
tbody tr:hover { background: var(--color-background); }
.num { text-align: right; font-variant-numeric: tabular-nums; }

@media (max-width: 900px) {
  .grid { grid-template-columns: 1fr; }
  .list ul { max-height: 16rem; }
}
</style>
