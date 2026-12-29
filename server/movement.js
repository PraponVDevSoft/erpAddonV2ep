import { Router } from 'express'
import { read, write } from './db.js'
import { requireAuth } from './auth.js'

// อ่านจาก view xapp_movement (header) และ xapp_movementline (lines) เท่านั้น เชื่อมกันด้วย m_movement_id
export const movementRouter = Router()
movementRouter.use(requireAuth)

// GET /api/movement?q=...  รายการใบขนย้ายล่าสุด (ค้นหาจากเลขที่เอกสาร/PO Reference/รายละเอียด/Planner)
movementRouter.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim()
    const limit = Math.min(Number(req.query.limit) || 50, 200)
    const { rows } = q
      ? await read(
          `SELECT * FROM xapp_movement
            WHERE documentno ILIKE $1 OR poreference ILIKE $1
               OR description ILIKE $1 OR planner ILIKE $1
            ORDER BY m_movement_id DESC LIMIT $2`,
          [`%${q}%`, limit]
        )
      : await read('SELECT * FROM xapp_movement ORDER BY m_movement_id DESC LIMIT $1', [limit])
    res.json({ ok: true, rows })
  } catch (err) {
    next(err)
  }
})

// GET /api/movement/:id[?src=mo]  header + lines ของใบขนย้ายใบเดียว (src=mo ใช้ view xapp_movementline_mo)
movementRouter.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) return res.status(400).json({ ok: false, error: 'Invalid id' })
    const [head, lines] = await Promise.all([
      read('SELECT * FROM xapp_movement WHERE m_movement_id = $1', [id]),
      read(
        `SELECT * FROM ${req.query.src === 'mo' ? 'xapp_movementline_mo' : 'xapp_movementline'}
          WHERE m_movement_id = $1 ORDER BY line, m_movementline_id`,
        [id]
      )
    ])
    if (!head.rows[0]) return res.status(404).json({ ok: false, error: 'Not found' })
    res.json({ ok: true, header: head.rows[0], lines: lines.rows })
  } catch (err) {
    next(err)
  }
})

// POST /api/movement/lines/:lineId/scan  body: { qty }  -> m_movementline.scancount1 + qty
// qty = 1 (สแกนที่กล่องสินค้า) หรือจำนวนต่อ Carton (สแกนที่กล่องบรรจุ)
// เขียนเฉพาะแถวที่ระบุด้วย m_movementline_id
const MAX_QTY = 100000
movementRouter.post('/lines/:lineId/scan', async (req, res, next) => {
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
        `UPDATE m_movementline
            SET scancount1 = coalesce(scancount1, 0) + $2
          WHERE m_movementline_id = $1
        RETURNING m_movementline_id, scancount1`,
        [lineId, qty]
      )
      return rows[0]
    })
    if (!row) return res.status(404).json({ ok: false, error: 'Line not found' })
    res.json({ ok: true, m_movementline_id: row.m_movementline_id, scancount1: row.scancount1 })
  } catch (err) {
    next(err)
  }
})
