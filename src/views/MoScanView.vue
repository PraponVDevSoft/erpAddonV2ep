<script setup>
import ScanPage from '@/components/ScanPage.vue'
import { getMo, listMo, scanLine } from '@/api.js'
import { fmt, fmtDate, statusText } from '@/format.js'

// หน้าเดียวใช้ร่วมกันหลายเมนู: ต่างกันที่หัวข้อ และคอลัมน์ที่นับตอนสแกน
//   counter = 1 -> qtycount1 (SM-Scan), counter = 2 -> qtycount2 (IP-Scan)
const props = defineProps({
  title: { type: String, required: true },
  group: { type: String, default: '' },
  counter: { type: Number, required: true, validator: (v) => v === 1 || v === 2 }
})

const headerFields = [
  { label: 'เลขที่ MO', value: (h) => h.documentno },
  { label: 'วันที่สั่ง', value: (h) => fmtDate(h.dateordered) },
  { label: 'กำหนดส่ง', value: (h) => fmtDate(h.datepromised) },
  { label: 'รหัสสินค้า', value: (h) => h.ProductCode },
  { label: 'ชื่อสินค้า', value: (h) => h.PoductName }, // สะกดตามชื่อคอลัมน์ใน view xapp_mo
  { label: 'Lot', value: (h) => h.lot },
  { label: 'BOM', value: (h) => h.BomValue },
  { label: 'BOM Name', value: (h) => h.BomName, span: 2 },
  { label: 'Planner', value: (h) => h.PlannerName },
  { label: 'จำนวนที่สั่ง', value: (h) => fmt(h.qtyentered) },
  { label: 'สถานะ', value: (h) => statusText(h.docstatus) }
]

const scanFields = [
  {
    key: 'ProductValue',
    label: 'Scan Barcode',
    placeholder: 'สแกนบาร์โค้ด (Code 128A) เพื่อค้นหารหัสสินค้า'
  }
]

// ตรึงคอลัมน์ที่หน้านี้นับไว้ขวาสุด ให้เห็นยอดเสมอแม้ตารางกว้างกว่าจอ
const pin = (n) => (props.counter === n ? 'right' : false)
const columns = [
  { prop: 'line', label: 'Line', width: 65, format: (v) => fmt(v, 0) },
  { prop: 'ProductValue', role: 'code', label: 'รหัส', width: 120 },
  { prop: 'ProductName', role: 'name', label: 'ชื่อ', width: 200 },
  { prop: 'qtybom', label: 'จำนวน/BOM', num: true, format: (v) => fmt(v, 4) },
  { prop: 'qtyentered', label: 'จำนวน', width: 90, num: true, format: fmt },
  { prop: 'qtycount1', label: 'SM-Scan', width: 90, num: true, format: fmt, fixed: pin(1), role: props.counter === 1 ? 'count' : undefined },
  { prop: 'qtycount2', label: 'IP-Scan', width: 90, num: true, format: fmt, fixed: pin(2), role: props.counter === 2 ? 'count' : undefined },
  { prop: 'UnitName', label: 'หน่วย', width: 80 },
  { prop: 'bom_assembly', label: 'แผนก', width: 100 },
  { prop: 'description', label: 'รายละเอียด', width: 160 }
]

// หน้านี้นับทีละ 1 เสมอ (ไม่มีโหมด Carton)
async function scan(l) {
  l[`qtycount${props.counter}`] = (await scanLine(l.pp_order_bomline_id, props.counter)).qtycount
}
</script>

<template>
  <ScanPage
    :title="title"
    :group="group"
    search-placeholder="ค้นหา เลขที่ MO / รหัสสินค้า / Lot"
    select-hint="เลือกใบสั่งผลิตจากรายการเพื่อดูรายละเอียด"
    :list="listMo"
    :get="getMo"
    id-key="pp_order_id"
    :subtitle="(o) => `${o.ProductCode} · Lot ${o.lot || '-'}`"
    :header-fields="headerFields"
    lines-title="รายการวัตถุดิบ"
    line-key="pp_order_bomline_id"
    :columns="columns"
    :scan-fields="scanFields"
    :scan="scan"
    :count-key="`qtycount${counter}`"
    :carton="false"
    not-found-text="Barcode ผิดพลาดกรุณาตรวจสอบ"
    :beeps="3"
  />
</template>
