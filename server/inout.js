import { Router } from 'express'
import { read, write } from './db.js'
import { requireAuth } from './auth.js'

// อ่านจาก view xapp_inout (header) และ xapp_inoutline (lines) เท่านั้น เชื่อมกันด้วย m_inout_id
// issotrx = 'Y' คือใบส่งสินค้าให้ลูกค้า (Customer Shipment)
export const inoutRouter = Router()
inoutRouter.use(requireAuth)

// GET /api/inout?q=...  รายการใบส่งสินค้าล่าสุด (ค้นหาจาก Shipment No./Order No./Invoice No./ลูกค้า)
inoutRouter.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim()
    const limit = Math.min(Number(req.query.limit) || 50, 200)
    const { rows } = q
      ? await read(
          `SELECT * FROM xapp_inout
            WHERE issotrx = 'Y'
              AND (documentno ILIKE $1 OR orderno ILIKE $1 OR invoiceno ILIKE $1
                   OR bpartnervalue ILIKE $1 OR bpartnername ILIKE $1)
            ORDER BY m_inout_id DESC LIMIT $2`,
          [`%${q}%`, limit]
        )
      : await read(
          `SELECT * FROM xapp_inout WHERE issotrx = 'Y' ORDER BY m_inout_id DESC LIMIT $1`,
          [limit]
        )
    res.json({ ok: true, rows })
  } catch (err) {
    next(err)
  }
})

// GET /api/inout/:id  header + lines ของใบส่งสินค้าใบเดียว
inoutRouter.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) return res.status(400).json({ ok: false, error: 'Invalid id' })
    const [head, lines] = await Promise.all([
      read('SELECT * FROM xapp_inout WHERE m_inout_id = $1', [id]),
      read('SELECT * FROM xapp_inoutline WHERE m_inout_id = $1 ORDER BY line, m_inoutline_id', [id])
    ])
    if (!head.rows[0]) return res.status(404).json({ ok: false, error: 'Not found' })
    res.json({ ok: true, header: head.rows[0], lines: lines.rows })
  } catch (err) {
    next(err)
  }
})

// POST /api/inout/lines/:lineId/scan  body: { qty }  -> m_inoutline.qtycount + qty
// qty = 1 (สแกนที่กล่องสินค้า) หรือจำนวนต่อ Carton (สแกนที่กล่องบรรจุ)
// เขียนเฉพาะแถวที่ระบุด้วย m_inoutline_id และต้องเป็นบรรทัดของใบส่งสินค้า (issotrx = 'Y') เท่านั้น
// เพราะ m_inoutline ใช้ร่วมกับใบรับสินค้า (ดู incoming.js)
const MAX_QTY = 100000
inoutRouter.post('/lines/:lineId/scan', async (req, res, next) => {
  try {
    const lineId = Number(req.params.lineId)
    if (!Number.isInteger(lineId) || lineId <= 0) {
      return res.status(400).json({ ok: false, error: 'Invalid line id' })
    }
    const qty = Number(req.body?.qty)
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
      return res.status(400).json({ ok: false, error: 'Invalid qty' })
    }
    // บวกได้ก็ต่อเมื่อไม่เกิน movementqty (เช็คในคำสั่ง UPDATE เดียว กันสแกนพร้อมกันหลายเครื่อง)
    const result = await write(async (client) => {
      const { rows } = await client.query(
        `UPDATE m_inoutline
            SET qtycount = coalesce(qtycount, 0) + $2
          WHERE m_inoutline_id = $1
            AND (movementqty IS NULL OR coalesce(qtycount, 0) + $2 <= movementqty)
            AND EXISTS (SELECT 1 FROM m_inout io
                         WHERE io.m_inout_id = m_inoutline.m_inout_id AND io.issotrx = 'Y')
        RETURNING m_inoutline_id, qtycount`,
        [lineId, qty]
      )
      if (rows[0]) return { row: rows[0] }
      // ไม่ถูกอัปเดต: ไม่พบแถว/ไม่ใช่ใบส่งสินค้า หรือจะเกินจำนวนที่จัดส่ง
      const cur = await client.query(
        `SELECT coalesce(qtycount, 0) AS qtycount, movementqty
           FROM m_inoutline
          WHERE m_inoutline_id = $1
            AND EXISTS (SELECT 1 FROM m_inout io
                         WHERE io.m_inout_id = m_inoutline.m_inout_id AND io.issotrx = 'Y')`,
        [lineId]
      )
      return { current: cur.rows[0] }
    })
    if (result.row) {
      return res.json({
        ok: true,
        m_inoutline_id: result.row.m_inoutline_id,
        qtycount: result.row.qtycount
      })
    }
    if (!result.current) return res.status(404).json({ ok: false, error: 'Line not found' })
    const { qtycount, movementqty } = result.current
    res.status(409).json({
      ok: false,
      error: `สแกนเกินจำนวนที่จัดส่ง (สแกนแล้ว ${Number(qtycount)} + ${qty} เกินจำนวนจัดส่ง ${Number(movementqty)})`
    })
  } catch (err) {
    next(err)
  }
})
