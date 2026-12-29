import { Router } from 'express'
import { read, write } from './db.js'
import { requireAuth } from './auth.js'

// อ่านจาก view xapp_mo (header) และ xapp_mobomline (lines) เท่านั้น
// หมายเหตุ: view หนัก ห้าม query ทั้ง view (เช่น count/group by) ต้องกรอง/limit เสมอ
export const moRouter = Router()
moRouter.use(requireAuth)

// GET /api/mo?q=...  รายการใบสั่งผลิตล่าสุด (ค้นหาจากเลขที่เอกสาร/รหัสสินค้า/Lot)
moRouter.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim()
    const limit = Math.min(Number(req.query.limit) || 50, 200)
    const { rows } = q
      ? await read(
          `SELECT * FROM xapp_mo
            WHERE documentno ILIKE $1 OR "ProductCode" ILIKE $1 OR lot ILIKE $1
            ORDER BY pp_order_id DESC LIMIT $2`,
          [`%${q}%`, limit]
        )
      : await read('SELECT * FROM xapp_mo ORDER BY pp_order_id DESC LIMIT $1', [limit])
    res.json({ ok: true, rows })
  } catch (err) {
    next(err)
  }
})

// GET /api/mo/:id  header + lines ของใบสั่งผลิตเดียว
moRouter.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) return res.status(400).json({ ok: false, error: 'Invalid id' })
    const [head, lines] = await Promise.all([
      read('SELECT * FROM xapp_mo WHERE pp_order_id = $1', [id]),
      read(
        'SELECT * FROM xapp_mobomline WHERE pp_order_id = $1 ORDER BY line, pp_order_bomline_id',
        [id]
      )
    ])
    if (!head.rows[0]) return res.status(404).json({ ok: false, error: 'Not found' })
    res.json({ ok: true, header: head.rows[0], lines: lines.rows })
  } catch (err) {
    next(err)
  }
})

// ชื่อคอลัมน์มาจาก whitelist นี้เท่านั้น (ห้ามนำค่าจาก request ไปต่อ SQL โดยตรง)
const COUNTER_SQL = {
  1: `UPDATE pp_order_bomline
         SET qtycount1 = coalesce(qtycount1, 0) + 1
       WHERE pp_order_bomline_id = $1
   RETURNING pp_order_bomline_id, qtycount1 AS qtycount`,
  2: `UPDATE pp_order_bomline
         SET qtycount2 = coalesce(qtycount2, 0) + 1
       WHERE pp_order_bomline_id = $1
   RETURNING pp_order_bomline_id, qtycount2 AS qtycount`
}

// POST /api/mo/lines/:lineId/scan/:counter  สแกนเจอรายการ -> qtycount1 (counter=1) หรือ qtycount2 (counter=2) + 1
// เป็นการเขียนเพียงจุดเดียวของระบบ: แก้เฉพาะแถวที่ระบุด้วย pp_order_bomline_id
moRouter.post('/lines/:lineId/scan/:counter', async (req, res, next) => {
  try {
    const lineId = Number(req.params.lineId)
    if (!Number.isInteger(lineId) || lineId <= 0) {
      return res.status(400).json({ ok: false, error: 'Invalid line id' })
    }
    const sql = COUNTER_SQL[req.params.counter]
    if (!sql) return res.status(400).json({ ok: false, error: 'Invalid counter' })
    const row = await write(async (client) => {
      const { rows } = await client.query(sql, [lineId])
      return rows[0]
    })
    if (!row) return res.status(404).json({ ok: false, error: 'Line not found' })
    res.json({ ok: true, pp_order_bomline_id: row.pp_order_bomline_id, qtycount: row.qtycount })
  } catch (err) {
    next(err)
  }
})
