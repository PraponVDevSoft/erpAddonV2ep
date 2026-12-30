<script setup>
import ScanPage from '@/components/ScanPage.vue'
import { getInout, listInout, scanInoutLine } from '@/api.js'
import { fmt, fmtDate } from '@/format.js'

const headerFields = [
  { label: 'Order No.', value: (h) => h.orderno },
  { label: 'วันที่ลูกค้าสั่ง', value: (h) => fmtDate(h.dateordered) },
  { label: 'Shipment No.', value: (h) => h.documentno },
  { label: 'วันที่จัดส่ง', value: (h) => fmtDate(h.movementdate) },
  { label: 'Invoice No.', value: (h) => h.invoiceno },
  { label: 'Invoice Date', value: (h) => fmtDate(h.dateinvoiced) },
  { label: 'รหัสลูกค้า', value: (h) => h.bpartnervalue },
  { label: 'ชื่อลูกค้า', value: (h) => h.bpartnername },
  { label: 'Sales Rep', value: (h) => h.salesrepresentative },
  { label: 'Warehouse', value: (h) => h.warehousevalue }
]

const scanFields = [
  { key: 'upc', label: 'Scan Barcode', placeholder: 'สแกนบาร์โค้ดเพื่อค้นหา UPC/EAN' }
]

const columns = [
  { prop: 'line', label: 'Line', width: 65, format: (v) => fmt(v, 0) },
  { prop: 'upc', label: 'UPC/EAN', width: 140 },
  { prop: 'productvalue', role: 'code', label: 'รหัสสินค้า', width: 120 },
  { prop: 'productname', role: 'name', label: 'ชื่อสินค้า', width: 200 },
  { prop: 'lot', label: 'Lot', width: 110 },
  { prop: 'qtyentered', label: 'จำนวนตามหน่วยขาย', num: true, format: fmt },
  { prop: 'movementqty', role: 'target', label: 'จำนวนหน่วยจัดเก็บ', num: true, format: fmt },
  { prop: 'qtycount', role: 'count', label: 'Scan', width: 80, num: true, format: fmt, fixed: 'right' }
]

async function scan(l, qty) {
  l.qtycount = (await scanInoutLine(l.m_inoutline_id, qty)).qtycount
}
</script>

<template>
  <ScanPage
    title="SH-จัดส่งให้ลูกค้า"
    group="Outgoing"
    search-placeholder="ค้นหา Shipment / Order / Invoice / ลูกค้า"
    select-hint="เลือกใบส่งสินค้าจากรายการเพื่อดูรายละเอียด"
    :list="listInout"
    :get="getInout"
    id-key="m_inout_id"
    :subtitle="(r) => `${r.bpartnervalue} · ${r.bpartnername}`"
    :header-fields="headerFields"
    :header-columns="2"
    lines-title="รายการสินค้า"
    line-key="m_inoutline_id"
    :columns="columns"
    :scan-fields="scanFields"
    :scan="scan"
    count-key="qtycount"
    target-key="movementqty"
  />
</template>
