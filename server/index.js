import express from 'express'
import { read } from './db.js'
import { authRouter } from './auth.js'
import { moRouter } from './mo.js'
import { inoutRouter } from './inout.js'
import { movementRouter } from './movement.js'
import { incomingRouter } from './incoming.js'

const app = express()
// อยู่หลัง nginx: ให้ req.ip เป็น IP จริงของผู้ใช้ (ใช้กับ login throttle) ตั้ง TRUST_PROXY=1 ใน .env เฉพาะตอนมี proxy
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1)
app.use(express.json())

app.use('/api/auth', authRouter)
app.use('/api/mo', moRouter)
app.use('/api/inout', inoutRouter)
app.use('/api/movement', movementRouter)
app.use('/api/incoming', incomingRouter)

// Health check: confirms DB connectivity and ADempiere version
app.get('/api/health', async (_req, res, next) => {
  try {
    const { rows } = await read(
      'SELECT current_database() AS db, (SELECT releaseno FROM ad_system LIMIT 1) AS release_no, (SELECT version FROM ad_system LIMIT 1) AS version'
    )
    res.json({ ok: true, ...rows[0] })
  } catch (err) {
    next(err)
  }
})

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err)
  res.status(500).json({ ok: false, error: err.message })
})

const port = Number(process.env.PORT || 3001)
// HOST=127.0.0.1 บน production ให้ API รับเฉพาะจาก nginx บนเครื่องเดียวกัน (ไม่ตั้ง = รับทุก interface เหมือนเดิม)
const host = process.env.HOST || undefined
app.listen(port, host, (err) => {
  // Express 5 ส่ง error ตอนเปิด port (เช่น port ถูกใช้อยู่) มาที่ callback นี้ ไม่ throw เอง
  if (err) {
    console.error(err.code === 'EADDRINUSE' ? `เปิดไม่ได้: port ${port} ถูกใช้งานอยู่แล้ว` : err)
    process.exit(1)
  }
  console.log(`API listening on ${host ?? 'all interfaces'}:${port}`)
})
