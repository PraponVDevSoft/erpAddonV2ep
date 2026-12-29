<script setup>
import { nextTick, onMounted, ref } from 'vue'
import { getInout, listInout, scanInoutLine } from '@/api.js'
import { beepWarning } from '@/scanBeep.js'

const q = ref('')
const rows = ref([])
const selected = ref(null)
const detail = ref(null)
const loadingList = ref(false)
const loadingDetail = ref(false)
const error = ref('')

const fmt = (n, d = 2) =>
  n == null ? '' : Number(n).toLocaleString('th-TH', { maximumFractionDigits: d })
const fmtDate = (s) => (s ? new Date(s).toLocaleDateString('th-TH') : '')
const statusText = { DR: 'Drafted', CO: 'Completed', IP: 'In Progress', CL: 'Closed', RE: 'Reversed' }

async function search() {
  error.value = ''
  loadingList.value = true
  try {
    rows.value = (await listInout(q.value.trim())).rows
  } catch (e) {
    error.value = e.message
  } finally {
    loadingList.value = false
  }
}

// ---- scan barcode: ค้นหาจาก UPC/EAN ในรายการที่โหลดมาแล้ว (ไม่ query ฐานข้อมูลซ้ำ) ----
const scanInput = ref(null)
const okButton = ref(null)
const scanMode = ref('item') // 'item' = สแกนที่กล่องสินค้า, 'carton' = สแกนที่กล่องบรรจุ/Carton
const cartonQty = ref(10)
const scanValue = ref('')
const hitId = ref(null)
const lastScan = ref('')
const scanError = ref(false)
const scanErrorText = ref('')
const NOT_FOUND_MESSAGE = 'ค้นหา barcode ไม่เจอ'

const focusScan = () => nextTick(() => scanInput.value?.focus())

async function showScanError(text) {
  scanErrorText.value = text
  scanError.value = true
  beepWarning(2)
  await nextTick()
  okButton.value?.focus()
}

async function onScan() {
  const code = scanValue.value.trim()
  scanValue.value = ''
  lastScan.value = ''
  if (!code || !detail.value) return

  // จำนวนต่อการสแกน 1 ครั้ง: กล่องสินค้า = 1, Carton = ตัวเลขที่กรอก
  const qty = scanMode.value === 'carton' ? Number(cartonQty.value) : 1
  if (!Number.isInteger(qty) || qty < 1) {
    error.value = 'กรุณากรอกจำนวนต่อ Carton เป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป'
    focusScan()
    return
  }
  error.value = ''

  const found = detail.value.lines.find(
    (l) => String(l.upc ?? '').trim().toUpperCase() === code.toUpperCase()
  )
  if (found) {
    hitId.value = found.m_inoutline_id
    try {
      // บวก qtycount ที่ฐานข้อมูล แล้วใช้ค่าที่ส่งกลับมาแสดง
      const res = await scanInoutLine(found.m_inoutline_id, qty)
      found.qtycount = res.qtycount
      lastScan.value = `พบ ${found.productvalue} · ${scanMode.value === 'carton' ? 'Carton' : 'กล่องสินค้า'} (+${qty})`
    } catch (e) {
      if (e.status === 409) {
        // สแกนเกินจำนวนที่จัดส่ง: server ไม่บวกให้ แสดง popup + เสียงเตือน
        await showScanError(e.message)
      } else {
        error.value = `บันทึกการสแกนไม่สำเร็จ: ${e.message}`
      }
    }
    await nextTick()
    document
      .getElementById(`line-${found.m_inoutline_id}`)
      ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    if (!scanError.value) focusScan()
  } else {
    hitId.value = null
    await showScanError(NOT_FOUND_MESSAGE)
  }
}

function closeScanError() {
  scanError.value = false
  focusScan()
}

async function select(r) {
  selected.value = r.m_inout_id
  error.value = ''
  detail.value = null
  hitId.value = null
  lastScan.value = ''
  scanError.value = false
  loadingDetail.value = true
  try {
    detail.value = await getInout(r.m_inout_id)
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
    <p class="breadcrumb">Outgoing</p>
    <h1>SH-จัดส่งให้ลูกค้า</h1>

    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <div class="grid">
      <section class="card list">
        <form class="search" @submit.prevent="search">
          <input v-model="q" placeholder="ค้นหา Shipment / Order / Invoice / ลูกค้า" />
          <button type="submit">ค้นหา</button>
        </form>
        <p v-if="loadingList" class="muted">กำลังโหลด…</p>
        <p v-else-if="!rows.length" class="muted">ไม่พบข้อมูล</p>
        <ul>
          <li
            v-for="r in rows"
            :key="r.m_inout_id"
            :class="{ active: r.m_inout_id === selected }"
            @click="select(r)"
          >
            <div class="row1">
              <strong>{{ r.documentno }}</strong>
              <span class="badge" :data-s="r.docstatus">{{
                statusText[r.docstatus] ?? r.docstatus
              }}</span>
            </div>
            <div class="muted">{{ r.bpartnervalue }} · {{ r.bpartnername }}</div>
          </li>
        </ul>
      </section>

      <section class="card detail">
        <p v-if="loadingDetail" class="muted">กำลังโหลด…</p>
        <p v-else-if="!detail" class="muted">เลือกใบส่งสินค้าทางซ้ายเพื่อดูรายละเอียด</p>
        <template v-else>
          <dl class="header">
            <div><dt>Order No.</dt><dd>{{ detail.header.orderno || '-' }}</dd></div>
            <div><dt>วันที่ลูกค้าสั่ง</dt><dd>{{ fmtDate(detail.header.dateordered) || '-' }}</dd></div>

            <div><dt>Shipment No.</dt><dd>{{ detail.header.documentno }}</dd></div>
            <div><dt>วันที่จัดส่ง</dt><dd>{{ fmtDate(detail.header.movementdate) || '-' }}</dd></div>

            <div><dt>Invoice No.</dt><dd>{{ detail.header.invoiceno || '-' }}</dd></div>
            <div><dt>Invoice Date</dt><dd>{{ fmtDate(detail.header.dateinvoiced) || '-' }}</dd></div>

            <div><dt>รหัสลูกค้า</dt><dd>{{ detail.header.bpartnervalue }}</dd></div>
            <div><dt>ชื่อลูกค้า</dt><dd>{{ detail.header.bpartnername }}</dd></div>

            <div><dt>Sales Rep</dt><dd>{{ detail.header.salesrepresentative || '-' }}</dd></div>
            <div><dt>Warehouse</dt><dd>{{ detail.header.warehousevalue || '-' }}</dd></div>
          </dl>

          <div class="scan">
            <fieldset class="modes">
              <legend>รูปแบบการสแกน</legend>
              <label class="radio">
                <input v-model="scanMode" type="radio" name="scanMode" value="item" @change="focusScan" />
                ที่กล่องสินค้า
              </label>
              <label class="radio">
                <input v-model="scanMode" type="radio" name="scanMode" value="carton" @change="focusScan" />
                ที่กล่องบรรจุ/Carton
              </label>
              <label class="qty">
                จำนวนต่อ Carton
                <input
                  v-model.number="cartonQty"
                  type="number"
                  min="1"
                  step="1"
                  :disabled="scanMode !== 'carton'"
                />
              </label>
            </fieldset>

            <form class="scan-row" @submit.prevent="onScan">
              <label for="scan-input">Scan Barcode</label>
              <input
                id="scan-input"
                ref="scanInput"
                v-model="scanValue"
                autocomplete="off"
                placeholder="สแกนบาร์โค้ดเพื่อค้นหา UPC/EAN"
              />
            </form>
            <p v-if="lastScan" class="scan-ok">{{ lastScan }}</p>
          </div>

          <h2>รายการสินค้า ({{ detail.lines.length }})</h2>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Line</th>
                  <th>UPC/EAN</th>
                  <th>รหัสสินค้า</th>
                  <th>ชื่อสินค้า</th>
                  <th>Lot</th>
                  <th class="num">จำนวนตามหน่วยขาย</th>
                  <th class="num">จำนวนหน่วยจัดเก็บ</th>
                  <th class="num">Scan</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!detail.lines.length">
                  <td colspan="8" class="muted">ไม่มีรายการ</td>
                </tr>
                <tr
                  v-for="l in detail.lines"
                  :id="`line-${l.m_inoutline_id}`"
                  :key="l.m_inoutline_id"
                  :class="{ hit: l.m_inoutline_id === hitId }"
                >
                  <td>{{ fmt(l.line, 0) }}</td>
                  <td>{{ l.upc }}</td>
                  <td>{{ l.productvalue }}</td>
                  <td>{{ l.productname }}</td>
                  <td>{{ l.lot }}</td>
                  <td class="num">{{ fmt(l.qtyentered) }}</td>
                  <td class="num">{{ fmt(l.movementqty) }}</td>
                  <td class="num">{{ fmt(l.qtycount) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </section>
    </div>

    <div v-if="scanError" class="backdrop" @keydown.esc="closeScanError">
      <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="scan-err-msg">
        <p id="scan-err-msg">{{ scanErrorText }}</p>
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

.header { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.9rem 1.25rem; }
.header dt { font-size: 0.8rem; color: var(--color-text-muted); }
.header dd { margin: 0; color: var(--color-heading); overflow-wrap: anywhere; }
.scan { margin-top: 1.25rem; padding-top: 1rem; border-top: 1px solid var(--color-border); display: flex; flex-direction: column; gap: 0.75rem; }
.modes { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1.5rem; border: 0; padding: 0; }
.modes legend { float: left; margin-right: 1rem; font-weight: 600; color: var(--color-heading); }
.radio, .qty { display: flex; align-items: center; gap: 0.4rem; cursor: pointer; }
.qty { cursor: default; }
.qty input { width: 90px; padding: 6px 8px; text-align: right; }
.qty input:disabled { background: var(--color-background-mute); color: var(--color-text-muted); }
.scan-row { display: flex; align-items: center; gap: 0.75rem; }
.scan-row label { font-weight: 600; color: var(--color-heading); white-space: nowrap; }
.scan-row input { flex: 1; min-width: 0; padding: 10px 12px; font-size: 1.05rem; }
.scan-ok { color: var(--color-success); font-size: 0.9rem; }

tbody tr.hit, tbody tr.hit:hover { background: #fff6d6; box-shadow: inset 4px 0 0 var(--color-warning); }

.backdrop { position: fixed; inset: 0; z-index: 100; display: flex; align-items: center; justify-content: center; background: rgba(15, 35, 66, 0.55); }
.dialog { min-width: 320px; max-width: 90vw; padding: 1.75rem 2rem; text-align: center; background: #fff; border-top: 6px solid var(--color-danger); border-radius: 12px; box-shadow: var(--shadow-md); }
.dialog p { margin-bottom: 1.25rem; font-size: 1.25rem; font-weight: 600; color: var(--color-danger); }
.dialog button { min-width: 100px; padding: 8px 20px; }

@media (max-width: 700px) {
  .header { grid-template-columns: 1fr; }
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
