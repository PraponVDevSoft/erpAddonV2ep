<script setup>
import ScanPage from '@/components/ScanPage.vue'
import { getIncoming, listIncoming, scanIncomingLine } from '@/api.js'
import { fmt, fmtDate, statusText } from '@/format.js'

const line = (v) => fmt(v, 0)

const headerFields = [
  { label: 'Doc No.', value: (h) => h.documentno },
  { label: 'วันที่รับ', value: (h) => fmtDate(h.movementdate) },
  { label: 'สถานะ', value: (h) => statusText(h.docstatus) },
  { label: 'PO No.', value: (h) => h.ponum },
  { label: 'วันที่สั่งซื้อ', value: (h) => fmtDate(h.podate), span: 2 },
  { label: 'รหัสผู้จำหน่าย', value: (h) => h.bpartnervalue },
  { label: 'ชื่อผู้จำหน่าย', value: (h) => h.bpartnername, span: 2 },
  { label: 'ผู้สั่งซื้อ', value: (h) => h.companyagent },
  { label: 'Warehouse', value: (h) => h.warehousevalue, span: 2 }
]

const scanFields = [
  { key: 'upc', label: 'UPC/EAN', placeholder: 'สแกนค้นหา UPC/EAN' },
  { key: 'productvalue', label: 'รหัสสินค้า/วัตถุดิบ', placeholder: 'สแกนค้นหารหัสสินค้า' },
  { key: 'upc_bp', label: 'UPC/EAN ของผู้จำหน่าย', placeholder: 'สแกนค้นหา UPC/EAN ของผู้จำหน่าย' },
  { key: 'vendorproductno', label: 'รหัสสินค้าของผู้จำหน่าย', placeholder: 'สแกนค้นหารหัสสินค้าของผู้จำหน่าย' }
]

const columns = [
  { prop: 'line', label: 'Line', width: 65, format: line },
  { prop: 'upc', label: 'UPC/EAN', width: 140 },
  { prop: 'productvalue', role: 'code', label: 'รหัสสินค้า', width: 120 },
  { prop: 'upc_bp', label: 'UPC/EAN ของผู้จำหน่าย', width: 140 },
  { prop: 'vendorproductno', label: 'รหัสสินค้าของผู้จำหน่าย', width: 130 },
  { prop: 'brand', label: 'Brand', width: 100 },
  { prop: 'partno', label: 'Part No', width: 110 },
  { prop: 'productname', role: 'name', label: 'ชื่อสินค้า', width: 200 },
  { prop: 'lot', label: 'Lot', width: 110 },
  { prop: 'id_atsi', label: 'ID <Attr>', width: 110 },
  { prop: 'qtyentered', label: 'จำนวนตามหน่วยซื้อ', num: true, format: fmt },
  { prop: 'movementqty', role: 'target', label: 'จำนวนหน่วยจัดเก็บ', num: true, format: fmt },
  { prop: 'qtycount', role: 'count', label: 'Scan', width: 80, num: true, format: fmt, fixed: 'right' }
]

// รายการใน PO ที่ใบรับอ้างอิง (อ่านอย่างเดียว)
const poTab = {
  label: 'รายการสั่งซื้อ PO',
  rows: (d) => d.poLines,
  rowKey: 'c_orderline_id',
  emptyText: (d) => (d.header.c_order_id ? 'ไม่มีรายการ' : 'ใบรับนี้ไม่ได้อ้างอิง PO'),
  columns: [
    { prop: 'line', label: 'Line', width: 65, format: line },
    { prop: 'upc', label: 'UPC/EAN', width: 140 },
    { prop: 'productvalue', role: 'code', label: 'รหัสสินค้า', width: 120 },
    { prop: 'productname', role: 'name', label: 'ชื่อสินค้า', width: 200 },
    { prop: 'attributevalue', label: 'Brand/Part No', width: 130 },
    { prop: 'qtyentered', label: 'จำนวนตามหน่วยซื้อ', num: true, format: fmt },
    { prop: 'qtyordered', label: 'จำนวนตามหน่วยจัดเก็บ', num: true, format: fmt },
    { prop: 'qtydelivered', label: 'จำนวนที่มาส่งแล้ว', num: true, format: fmt },
    { prop: 'qtyreserved', label: 'จำนวนค้างส่ง', num: true, format: fmt }
  ]
}

async function scan(l, qty) {
  l.qtycount = (await scanIncomingLine(l.m_inoutline_id, qty)).qtycount
}
</script>

<template>
  <ScanPage
    title="QA-ตรวจรับวัตถุดิบ"
    group="Incoming"
    search-placeholder="ค้นหา Doc No. / PO No. / ผู้จำหน่าย / ผู้สั่งซื้อ"
    select-hint="เลือกใบรับจากรายการเพื่อดูรายละเอียด"
    :list="listIncoming"
    :get="getIncoming"
    id-key="m_inout_id"
    :subtitle="(r) => `${fmtDate(r.movementdate)} · ${r.bpartnername || '-'}`"
    :header-fields="headerFields"
    lines-title="รายการที่ตรวจรับ"
    line-key="m_inoutline_id"
    :columns="columns"
    :extra-tab="poTab"
    :scan-fields="scanFields"
    :scan="scan"
    count-key="qtycount"
    target-key="movementqty"
    :auto-focus="false"
  />
</template>
