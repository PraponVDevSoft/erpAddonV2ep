<script setup>
import ScanPage from '@/components/ScanPage.vue'
import { getMovement, listMovement, scanMovementLine } from '@/api.js'
import { fmt, fmtDate, statusText } from '@/format.js'

// ใช้หน้าเดียวกันทั้ง MM (src ว่าง = xapp_movementline) และ SM ตามใบโอนจ่าย (src='mo' = xapp_movementline_mo)
const props = defineProps({
  title: { type: String, default: 'MM-ขนย้ายระหว่างคลัง' },
  group: { type: String, default: 'Outgoing' },
  src: { type: String, default: '' }
})
const isMo = props.src === 'mo'

const headerFields = [
  { label: 'เลขที่', value: (h) => h.documentno },
  { label: 'วันที่', value: (h) => fmtDate(h.movementdate) },
  { label: 'Status', value: (h) => statusText(h.docstatus) },
  { label: 'เลขที่อ้างอิง', value: (h) => h.poreference },
  { label: 'คนทำรายการ', value: (h) => h.planner, span: 2 },
  { label: 'หมายเหตุ', value: (h) => h.description, span: 3 }
]

// MM ใช้ช่องสแกนเดียว (upc), SM ตามใบโอนจ่ายมี 3 ช่อง ค้นคนละคอลัมน์
const scanFields = isMo
  ? [
      { key: 'upc', label: 'UPC/EAN', placeholder: 'สแกนค้นหา UPC/EAN' },
      { key: 'productvalue', label: 'รหัสสินค้าวัตถุดิบ', placeholder: 'สแกนค้นหารหัสสินค้า' },
      { key: 'id_atsi', label: 'ID/Part', placeholder: 'สแกนค้นหา ID/Part' }
    ]
  : [{ key: 'upc', label: 'Scan Barcode', placeholder: 'สแกนบาร์โค้ดเพื่อค้นหา UPC/EAN' }]

const columns = [
  { prop: 'line', label: 'Line', width: 65, format: (v) => fmt(v, 0) },
  { prop: 'upc', label: 'UPC/EAN', width: 140 },
  { prop: 'productvalue', role: 'code', label: 'รหัสสินค้า', width: 120 },
  { prop: 'productname', role: 'name', label: 'ชื่อสินค้า', width: 200 },
  ...(isMo
    ? [
        { prop: 'id_atsi', label: 'ID/Part' },
        { prop: 'brand_partno', label: 'Brand/Part', width: 130 },
        { prop: 'lot', label: 'Lot' }
      ]
    : [
        { prop: 'lot', label: 'Lot' },
        { prop: 'locator', label: 'จาก Locator' },
        { prop: 'locatorto', label: 'ไป Locator' }
      ]),
  { prop: 'movementqty', role: 'target', label: 'จำนวน', width: 90, num: true, format: fmt },
  { prop: 'scancount1', role: 'count', label: isMo ? 'Scan/Count' : 'Scan', width: 100, num: true, format: fmt, fixed: 'right' }
]

const get = (id) => getMovement(id, props.src)

async function scan(l, qty) {
  l.scancount1 = (await scanMovementLine(l.m_movementline_id, qty)).scancount1
}
</script>

<template>
  <ScanPage
    :title="title"
    :group="group"
    search-placeholder="ค้นหา เลขที่เอกสาร / PO Ref. / รายละเอียด / Planner"
    select-hint="เลือกใบขนย้ายจากรายการเพื่อดูรายละเอียด"
    :list="listMovement"
    :get="get"
    id-key="m_movement_id"
    :subtitle="(r) => `${fmtDate(r.movementdate)} · ${r.description || '-'}`"
    :header-fields="headerFields"
    lines-title="รายการสินค้า"
    line-key="m_movementline_id"
    :columns="columns"
    :scan-fields="scanFields"
    :scan="scan"
    count-key="scancount1"
    target-key="movementqty"
  />
</template>
