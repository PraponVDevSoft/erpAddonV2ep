import { AsyncLocalStorage } from 'node:async_hooks'
import pg from 'pg'

// ชุดข้อมูล (database) ที่เลือกได้ตอน login: '1', '2', 'training'
// training ใช้ DB_* ; ชุด 1/2 ใช้ DS1_* / DS2_* ถ้าไม่ได้ตั้งค่า (ไม่มี NAME) จะใช้ไม่ได้ ไม่ fallback ไปชุดอื่น
export const DATASETS = {
  '1': { label: '1', prefix: 'DS1_' },
  '2': { label: '2', prefix: 'DS2_' },
  training: { label: 'Training', prefix: 'DB_' }
}
export const DEFAULT_DATASET = 'training'

function configOf(id) {
  const p = DATASETS[id].prefix
  const e = process.env
  const name = e[`${p}NAME`]
  if (!name) return null
  return {
    host: e[`${p}HOST`] || e.DB_HOST,
    port: Number(e[`${p}PORT`] || 5432),
    database: name,
    user: e[`${p}USER`] || e.DB_USER,
    password: e[`${p}PASSWORD`] ?? e.DB_PASSWORD,
    connectionTimeoutMillis: 8000
  }
}

export const isDataset = (id) => Object.hasOwn(DATASETS, id)
export const isConfigured = (id) => isDataset(id) && !!configOf(id)

// pools แยกตามชุดข้อมูล สร้างเมื่อใช้ครั้งแรก
const pools = new Map()
function poolsFor(id) {
  let p = pools.get(id)
  if (p) return p
  const cfg = configOf(id)
  if (!cfg) throw new Error(`ชุดข้อมูล ${id} ยังไม่ได้ตั้งค่า`)
  p = {
    // Read pool: every transaction is read-only at the PostgreSQL level,
    // so a bug in a query can never modify ERP data.
    read: new pg.Pool({ ...cfg, max: 5, options: '-c default_transaction_read_only=on' }),
    // Write pool: use only through write() for explicit, narrow UPDATEs.
    write: new pg.Pool({ ...cfg, max: 2 })
  }
  pools.set(id, p)
  return p
}

// ชุดข้อมูลของ request ปัจจุบัน (ตั้งใน requireAuth / login) ทำให้ read()/write() ใช้ชุดของผู้ใช้ที่ login
const als = new AsyncLocalStorage()
export const runWithDataset = (id, fn) => als.run({ dataset: id }, fn)
const current = () => als.getStore()?.dataset ?? DEFAULT_DATASET

export const read = (text, params = []) => poolsFor(current()).read.query(text, params)

// Runs fn(client) in a transaction; rolls back on error.
export async function write(fn) {
  const client = await poolsFor(current()).write.connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}
