import { Router } from 'express'
import { read, write } from './db.js'
import { requireAuth } from './auth.js'

// อ่านจาก view xapp_incoming (header, issotrx='N' = ใบรับสินค้า) และ xapp_incomingline (lines)
// เชื่อมกันด้วย m_inout_id  เขียนฐานข้อมูลเฉพาะ POST .../scan (m_inoutline.qtycount)
export const incomingRouter = Router()
incomingRouter.use(requireAuth)

// GET /api/incoming?q=...  รายการใบรับล่าสุด (ค้นหาจากเลขที่/PO/ผู้จำหน่าย/ผู้สั่งซื้อ)
incomingRouter.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim()
    const limit = Math.min(Number(req.query.limit) || 50, 200)
    const { rows } = q
      ? await read(
          `SELECT * FROM xapp_incoming
            WHERE issotrx = 'N'
              AND (documentno ILIKE $1 OR ponum ILIKE $1 OR bpartnervalue ILIKE $1
                   OR bpartnername ILIKE $1 OR companyagent ILIKE $1)
            ORDER BY m_inout_id DESC LIMIT $2`,
          [`%${q}%`, limit]
        )
      : await read(
          `SELECT * FROM xapp_incoming WHERE issotrx = 'N' ORDER BY m_inout_id DESC LIMIT $1`,
          [limit]
        )
    res.json({ ok: true, rows })
  } catch (err) {
    next(err)
  }
})

// GET /api/incoming/:id  header + lines ของใบรับใบเดียว
incomingRouter.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) return res.status(400).json({ ok: false, error: 'Invalid id' })
    const [head, lines] = await Promise.all([
      read(`SELECT * FROM xapp_incoming WHERE m_inout_id = $1 AND issotrx = 'N'`, [id]),
      read('SELECT * FROM xapp_incomingline WHERE m_inout_id = $1 ORDER BY line, m_inoutline_id', [id])
    ])
    if (!head.rows[0]) return res.status(404).json({ ok: false, error: 'Not found' })
    // tab 2: รายการใน PO เชื่อมด้วย c_order_id (ใบรับที่ไม่อ้าง PO จะไม่มี)
    const orderId = head.rows[0].c_order_id
    const poLines = orderId
      ? (await read('SELECT * FROM xapp_incomingpoline WHERE c_order_id = $1 ORDER BY line, c_orderline_id', [orderId])).rows
      : []
    res.json({ ok: true, header: head.rows[0], lines: lines.rows, poLines })
  } catch (err) {
    next(err)
  }
})

// POST /api/incoming/lines/:lineId/scan  body: { qty }  -> m_inoutline.qtycount + qty
// qty = 1 (สแกนที่กล่องสินค้า) หรือจำนวนต่อ Carton (สแกนที่กล่องบรรจุ)
// เขียนเฉพาะแถวที่ระบุด้วย m_inoutline_id และต้องเป็นบรรทัดของใบรับ (issotrx = 'N') เท่านั้น
// เพราะ m_inoutline ใช้ร่วมกับใบส่งสินค้า ซึ่งต้องผ่านการกันสแกนเกินใน inout.js
const MAX_QTY = 100000
incomingRouter.post('/lines/:lineId/scan', async (req, res, next) => {
  try {
    const lineId = Number(req.params.lineId)
    if (!Number.isInteger(lineId) || lineId <= 0) {
      return res.status(400).json({ ok: false, error: 'Invalid line id' })
    }
    const qty = Number(req.body?.qty)
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
      return res.status(400).json({ ok: false, error: 'Invalid qty' })
    }
    const row = await write(async (client) => {
      const { rows } = await client.query(
        `UPDATE m_inoutline
            SET qtycount = coalesce(qtycount, 0) + $2
          WHERE m_inoutline_id = $1
            AND EXISTS (SELECT 1 FROM m_inout io
                         WHERE io.m_inout_id = m_inoutline.m_inout_id AND io.issotrx = 'N')
        RETURNING m_inoutline_id, qtycount`,
        [lineId, qty]
      )
      return rows[0]
    })
    if (!row) return res.status(404).json({ ok: false, error: 'Line not found' })
    res.json({ ok: true, m_inoutline_id: row.m_inoutline_id, qtycount: row.qtycount })
  } catch (err) {
    next(err)
  }
})
