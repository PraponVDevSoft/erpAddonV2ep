import crypto from 'node:crypto'
import { Router } from 'express'
import { DATASETS, DEFAULT_DATASET, isConfigured, isDataset, read, runWithDataset } from './db.js'

// ADempiere 3.9.x password check (see org.compiere.model.MUser / Secure):
//  - salted:   hash = hex( SHA-512 x1000 ) of  SHA-512(salt || utf8(password))
//  - legacy:   no salt -> password column holds clear text
function sha512Salted(password, saltHex) {
  let buf = crypto
    .createHash('sha512')
    .update(Buffer.from(saltHex, 'hex'))
    .update(Buffer.from(password, 'utf8'))
    .digest()
  for (let i = 0; i < 1000; i++) {
    buf = crypto.createHash('sha512').update(buf).digest()
  }
  return buf.toString('hex')
}

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest()
  const hb = crypto.createHash('sha256').update(String(b)).digest()
  return crypto.timingSafeEqual(ha, hb)
}

export function checkPassword(input, stored, salt) {
  if (stored == null) return false
  if (salt) return safeEqual(sha512Salted(input, salt), stored.toLowerCase())
  return safeEqual(input, stored)
}

// ---- sessions (in memory; cleared on server restart) ----
const SESSION_MS = 8 * 60 * 60 * 1000
const sessions = new Map()

function getCookie(req, name) {
  const m = (req.headers.cookie || '').match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return m ? decodeURIComponent(m[1]) : null
}

export function currentUser(req) {
  const sid = getCookie(req, 'sid')
  const s = sid && sessions.get(sid)
  if (!s) return null
  if (s.expires < Date.now()) {
    sessions.delete(sid)
    return null
  }
  return s.user
}

export function requireAuth(req, res, next) {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ ok: false, error: 'Not logged in' })
  req.user = user
  // ให้ read()/write() ตลอด request นี้ใช้ชุดข้อมูลที่ผู้ใช้เลือกตอน login
  runWithDataset(user.dataset, next)
}

// ---- brute-force throttle: 5 failures / 5 min per ip+user ----
const fails = new Map()
const WINDOW_MS = 5 * 60 * 1000
function throttled(key) {
  const f = fails.get(key)
  return !!f && f.until > Date.now() && f.count >= 5
}
function noteFail(key) {
  const f = fails.get(key)
  if (!f || f.until < Date.now()) fails.set(key, { count: 1, until: Date.now() + WINDOW_MS })
  else f.count++
}

export const authRouter = Router()

authRouter.post('/login', async (req, res, next) => {
  try {
    const username = String(req.body?.username ?? '').trim()
    const password = String(req.body?.password ?? '')
    if (!username || !password) {
      return res.status(400).json({ ok: false, error: 'Username and password are required' })
    }
    const dataset = String(req.body?.dataset ?? DEFAULT_DATASET)
    if (!isDataset(dataset)) {
      return res.status(400).json({ ok: false, error: 'ชุดข้อมูลไม่ถูกต้อง' })
    }
    if (!isConfigured(dataset)) {
      return res
        .status(400)
        .json({ ok: false, error: `ชุดข้อมูล ${DATASETS[dataset].label} ยังไม่ได้ตั้งค่า` })
    }
    const key = `${req.ip}|${username.toLowerCase()}`
    if (throttled(key)) {
      return res.status(429).json({ ok: false, error: 'Too many attempts, try again later' })
    }

    // ตรวจรหัสผ่านกับตาราง ad_user ของชุดข้อมูลที่เลือก
    const { rows } = await runWithDataset(dataset, () =>
      read(
        `SELECT ad_user_id, value, name, password, salt
           FROM ad_user
          WHERE isloginuser = 'Y' AND isactive = 'Y' AND value = $1`,
        [username]
      )
    )
    const u = rows[0]
    // Always run a hash so response time doesn't reveal whether the user exists
    const ok = u
      ? checkPassword(password, u.password, u.salt)
      : (checkPassword(password, 'x', '0000000000000000'), false)
    if (!ok) {
      noteFail(key)
      return res.status(401).json({ ok: false, error: 'Invalid username or password' })
    }
    fails.delete(key)

    const sid = crypto.randomBytes(32).toString('hex')
    const user = {
      id: Number(u.ad_user_id),
      username: u.value,
      name: u.name,
      dataset,
      datasetLabel: DATASETS[dataset].label
    }
    sessions.set(sid, { user, expires: Date.now() + SESSION_MS })
    // secure เฉพาะตอนเข้าผ่าน HTTPS (req.secure ต้องตั้ง TRUST_PROXY ให้เชื่อ X-Forwarded-Proto จาก nginx) dev แบบ http ยังใช้ได้
    res.cookie('sid', sid, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: SESSION_MS })
    res.json({ ok: true, user })
  } catch (err) {
    next(err)
  }
})

authRouter.get('/me', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ ok: false })
  res.json({ ok: true, user })
})

authRouter.post('/logout', (req, res) => {
  const sid = getCookie(req, 'sid')
  if (sid) sessions.delete(sid)
  res.clearCookie('sid')
  res.json({ ok: true })
})
