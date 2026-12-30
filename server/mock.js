// API จำลองสำหรับพัฒนาหน้าเว็บโดยไม่มีฐานข้อมูล: `pnpm mock` แทน `pnpm server`
// ข้อมูลทั้งหมดสมมติและอยู่ในหน่วยความจำ (restart แล้วกลับค่าเดิม) login ด้วย username/password อะไรก็ได้
// ห้ามใช้บน production: รับเฉพาะ 127.0.0.1
import express from 'express'

if (process.env.NODE_ENV === 'production') throw new Error('mock.js ใช้สำหรับพัฒนาเท่านั้น')

const LABELS = { 1: '1', 2: '2', training: 'Training' }
const STATUSES = ['DR', 'IP', 'CO', 'CL', 'RE']
const day = (n) => new Date(Date.UTC(2026, 11, 1 + n)).toISOString()

const product = (i) => ({
  upc: `885000000${String(i).padStart(4, '0')}`,
  productvalue: `RM-${1000 + i}`,
  productname: `วัตถุดิบตัวอย่าง ${i}`,
  lot: `L26-${String(i).padStart(3, '0')}`,
  id_atsi: `ID-${500 + i}`,
  brand: 'DEMO',
  partno: `PN-${i}`
})
const docs = (count, fn) => Array.from({ length: count }, (_, i) => fn(i + 1))
const linesOf = (doc, fn, count = 12) => docs(count, (i) => fn(doc * 100 + i, i))

const incoming = docs(8, (n) => ({
  header: {
    m_inout_id: n, documentno: `MR-${2600 + n}`, movementdate: day(n), docstatus: STATUSES[n % 5],
    c_order_id: n === 2 ? null : n, ponum: n === 2 ? null : `PO-${7000 + n}`, podate: n === 2 ? null : day(n - 5),
    bpartnervalue: `V-${n}`, bpartnername: `ผู้จำหน่ายตัวอย่าง ${n}`, companyagent: 'ผู้สั่งซื้อตัวอย่าง', warehousevalue: 'WH-RM'
  },
  lines: linesOf(n, (id, i) => ({
    m_inoutline_id: id, line: i * 10, ...product(i), upc_bp: `VUPC${i}`, vendorproductno: `VP-${i}`,
    qtyentered: i, movementqty: i * 10, qtycount: null
  })),
  poLines: n === 2 ? [] : linesOf(n, (id, i) => ({
    c_orderline_id: id, line: i * 10, ...product(i), attributevalue: `DEMO/PN-${i}`,
    qtyentered: i * 2, qtyordered: i * 20, qtydelivered: i * 10, qtyreserved: i * 10
  }), 5)
}))

const inout = docs(8, (n) => ({
  header: {
    m_inout_id: 100 + n, documentno: `SH-${2600 + n}`, movementdate: day(n), docstatus: STATUSES[n % 5],
    orderno: `SO-${n}`, dateordered: day(n - 3), invoiceno: `INV-${n}`, dateinvoiced: day(n),
    bpartnervalue: `C-${n}`, bpartnername: `ลูกค้าตัวอย่าง ${n}`, salesrepresentative: 'พนักงานขายตัวอย่าง', warehousevalue: 'WH-FG'
  },
  lines: linesOf(100 + n, (id, i) => ({
    m_inoutline_id: id, line: i * 10, ...product(i), qtyentered: i, movementqty: i + 1, qtycount: 0
  }))
}))

const movement = docs(8, (n) => ({
  header: {
    m_movement_id: n, documentno: `MV-${2600 + n}`, movementdate: day(n), docstatus: STATUSES[n % 5],
    poreference: `REF-${n}`, planner: 'ผู้วางแผนตัวอย่าง', description: `โอนวัตถุดิบตัวอย่าง ${n}`
  },
  lines: linesOf(n, (id, i) => ({
    m_movementline_id: id, line: i * 10, ...product(i), brand_partno: `DEMO/PN-${i}`,
    locator: 'A-01', locatorto: 'B-02', movementqty: i * 5, scancount1: null
  }))
}))

const mo = docs(8, (n) => ({
  header: {
    pp_order_id: n, documentno: `MO-${2600 + n}`, dateordered: day(n), datepromised: day(n + 7), docstatus: STATUSES[n % 4],
    ProductCode: `FG-${n}`, PoductName: `สินค้าสำเร็จรูปตัวอย่าง ${n}`, lot: `FG26-${n}`,
    BomValue: `BOM-${n}`, BomName: `สูตรตัวอย่าง ${n}`, PlannerName: 'ผู้วางแผนตัวอย่าง', qtyentered: 1000 * n
  },
  lines: linesOf(n, (id, i) => ({
    pp_order_bomline_id: id, line: i * 10, ProductValue: `RM-${1000 + i}`, ProductName: `วัตถุดิบตัวอย่าง ${i}`,
    qtybom: i / 8, qtyentered: 125 * n * i, qtycount1: null, qtycount2: null,
    UnitName: 'PCS', bom_assembly: 'ASSY', description: ''
  }))
}))

const app = express()
app.use(express.json())

let user = null // session เดียวพอสำหรับเครื่องพัฒนา
app.post('/api/auth/login', (req, res) => {
  const { username, password, dataset = 'training' } = req.body ?? {}
  if (!username || !password) return res.status(400).json({ ok: false, error: 'Username and password are required' })
  if (!Object.hasOwn(LABELS, dataset)) return res.status(400).json({ ok: false, error: 'ชุดข้อมูลไม่ถูกต้อง' })
  user = { id: 0, username, name: `${username} (จำลอง)`, dataset, datasetLabel: `${LABELS[dataset]} (ข้อมูลจำลอง)` }
  res.json({ ok: true, user })
})
app.get('/api/auth/me', (_req, res) => (user ? res.json({ ok: true, user }) : res.status(401).json({ ok: false })))
app.post('/api/auth/logout', (_req, res) => {
  user = null
  res.json({ ok: true })
})
app.use('/api', (_req, res, next) => (user ? next() : res.status(401).json({ ok: false, error: 'Not logged in' })))

function resource(path, data, idKey, lineKey, countKey, { cap = false } = {}) {
  app.get(`/api/${path}`, (req, res) => {
    const q = String(req.query.q ?? '').toLowerCase()
    const rows = data.map((d) => d.header).filter((h) => JSON.stringify(Object.values(h)).toLowerCase().includes(q))
    res.json({ ok: true, rows: rows.reverse() })
  })
  app.get(`/api/${path}/:id`, (req, res) => {
    const doc = data.find((d) => d.header[idKey] === Number(req.params.id))
    doc ? res.json({ ok: true, ...doc }) : res.status(404).json({ ok: false, error: 'Not found' })
  })
  app.post([`/api/${path}/lines/:lineId/scan`, `/api/${path}/lines/:lineId/scan/:counter`], (req, res) => {
    const line = data.flatMap((d) => d.lines).find((l) => l[lineKey] === Number(req.params.lineId))
    if (!line) return res.status(404).json({ ok: false, error: 'Line not found' })
    const { counter } = req.params
    const key = counter ? `${countKey}${counter}` : countKey
    const qty = counter ? 1 : Number(req.body?.qty)
    if (!Number.isInteger(qty) || qty < 1) return res.status(400).json({ ok: false, error: 'Invalid qty' })
    const now = line[key] ?? 0
    if (cap && now + qty > line.movementqty) {
      return res.status(409).json({
        ok: false,
        error: `สแกนเกินจำนวนที่จัดส่ง (สแกนแล้ว ${now} + ${qty} เกินจำนวนจัดส่ง ${line.movementqty})`
      })
    }
    line[key] = now + qty
    res.json({ ok: true, [lineKey]: line[lineKey], [counter ? 'qtycount' : countKey]: line[key] })
  })
}
resource('incoming', incoming, 'm_inout_id', 'm_inoutline_id', 'qtycount')
resource('inout', inout, 'm_inout_id', 'm_inoutline_id', 'qtycount', { cap: true })
resource('movement', movement, 'm_movement_id', 'm_movementline_id', 'scancount1')
resource('mo', mo, 'pp_order_id', 'pp_order_bomline_id', 'qtycount')

const port = Number(process.env.PORT || 3001)
app.listen(port, '127.0.0.1', (err) => {
  // Express 5 ส่ง error ตอนเปิด port (เช่น port ถูกใช้อยู่) มาที่ callback นี้ ไม่ throw เอง
  if (err) {
    console.error(err.code === 'EADDRINUSE' ? `เปิดไม่ได้: port ${port} ถูกใช้งานอยู่แล้ว` : err)
    process.exit(1)
  }
  console.log(`Mock API (ข้อมูลจำลอง) on 127.0.0.1:${port}`)
})
