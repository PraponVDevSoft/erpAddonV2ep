<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

// สแกนด้วยกล้อง: อ่านได้ 1 ครั้งแล้วหยุด รอผู้ใช้กด "สแกนต่อ"
// เพราะกล้องเห็นบาร์โค้ดเดิมหลายครั้งต่อวินาที และทุกครั้งที่อ่านจะบวกยอดลงฐานข้อมูล
// โหลดไฟล์นี้ (รวมตัวอ่านบาร์โค้ด) เฉพาะเมื่อเปิดกล้อง ดู defineAsyncComponent ใน ScanPage
const props = defineProps({
  mode: { type: String, default: '' }, // เช่น "รหัสสินค้า · Carton ×10"
  scan: { type: Function, required: true } // async (code) => บันทึกการสแกน
})
const emit = defineEmits(['close'])

// ใช้ไฟล์ wasm ในแอปเอง ไม่ดึงจาก CDN (เครื่องหน้างานอาจออกอินเทอร์เน็ตไม่ได้)
prepareZXingModule({ overrides: { locateFile: () => wasmUrl } })
const OPTIONS = {
  formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE', 'Code128', 'QRCode'],
  maxNumberOfSymbols: 4
}
const INTERVAL_MS = 120
const GUIDE = { width: 0.86, height: 0.6 } // กรอบเล็ง เทียบกับพื้นที่ภาพ (ใช้ทั้งวาดกรอบและตัดภาพ)

const open = ref(true)
const video = ref(null)
const state = ref('starting') // starting | scanning | saving | paused | failed
const message = ref('')
const hint = ref('')
let stream = null
let timer = 0
let alive = true
let previous = '' // ต้องอ่านได้ค่าเดิม 2 ภาพติดกันจึงนับ กันการอ่านผิดจากภาพเบลอ
const canvas = document.createElement('canvas')

const FAILURES = {
  NotAllowedError: 'ยังไม่ได้อนุญาตให้ใช้กล้อง กรุณาอนุญาตในการตั้งค่าของเบราว์เซอร์แล้วลองใหม่',
  NotFoundError: 'ไม่พบกล้องในเครื่องนี้',
  NotReadableError: 'เปิดกล้องไม่ได้ อาจมีแอปอื่นใช้กล้องอยู่'
}

function fail(text) {
  stop()
  message.value = text
  state.value = 'failed'
}

async function start() {
  state.value = 'starting'
  if (!navigator.mediaDevices?.getUserMedia) {
    return fail('เบราว์เซอร์ไม่ให้ใช้กล้องในหน้านี้ ต้องเปิดแอปผ่าน https://')
  }
  try {
    const s = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
    })
    if (!alive) return s.getTracks().forEach((t) => t.stop()) // ปิดหน้าต่างไปก่อนกล้องพร้อม
    stream = s
    s.getVideoTracks()[0].addEventListener('ended', () => fail('กล้องหยุดทำงาน กรุณาลองใหม่'))
    video.value.srcObject = s
    await video.value.play()
    if (alive) resume()
  } catch (e) {
    if (alive) fail(FAILURES[e.name] ?? `เปิดกล้องไม่ได้: ${e.message}`)
  }
}

function stop() {
  clearTimeout(timer)
  stream?.getTracks().forEach((t) => t.stop())
  stream = null
}

function resume() {
  previous = ''
  hint.value = ''
  state.value = 'scanning'
  timer = setTimeout(tick, INTERVAL_MS)
}

// ตัดเฉพาะส่วนในกรอบเล็ง (วิดีโอแสดงแบบ object-fit: cover) เพื่อไม่ให้อ่านบาร์โค้ดข้างๆ
function grab() {
  const v = video.value
  const scale = Math.max(v.clientWidth / v.videoWidth, v.clientHeight / v.videoHeight)
  const w = Math.round((v.clientWidth * GUIDE.width) / scale)
  const h = Math.round((v.clientHeight * GUIDE.height) / scale)
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, w, h)
  return ctx.getImageData(0, 0, w, h)
}

async function tick() {
  if (state.value !== 'scanning') return
  try {
    if (video.value?.videoWidth && video.value.clientWidth) {
      const found = (await readBarcodes(grab(), OPTIONS)).filter((r) => r.isValid && r.text)
      if (!alive || state.value !== 'scanning') return
      const codes = [...new Set(found.map((r) => r.text))]
      hint.value = codes.length > 1 ? 'เห็นหลายบาร์โค้ด เลื่อนให้เหลืออันเดียวในกรอบ' : ''
      const code = codes.length === 1 ? codes[0] : ''
      if (code && code === previous) return await accept(code)
      previous = code
    }
  } catch (e) {
    if (alive) fail(`อ่านบาร์โค้ดไม่ได้: ${e.message}`)
    return
  }
  timer = setTimeout(tick, INTERVAL_MS)
}

async function accept(code) {
  state.value = 'saving'
  navigator.vibrate?.(80)
  await props.scan(code)
  if (alive && state.value === 'saving') state.value = 'paused'
}

// สลับไปแอปอื่นหรือล็อกจอ: ปิดกล้อง ไม่ปล่อยให้ทำงานอยู่เบื้องหลัง
const onHidden = () => document.hidden && (open.value = false)

onMounted(() => {
  document.addEventListener('visibilitychange', onHidden)
  start()
})
onBeforeUnmount(() => {
  alive = false
  document.removeEventListener('visibilitychange', onHidden)
  stop()
})
</script>

<template>
  <el-dialog
    v-model="open"
    title="สแกนด้วยกล้อง"
    width="min(560px, 94vw)"
    align-center
    append-to-body
    :close-on-click-modal="false"
    class="camera-dialog"
    @close="stop"
    @closed="emit('close')"
  >
    <p v-if="mode" class="mode">{{ mode }}</p>
    <el-alert v-if="state === 'failed'" :title="message" type="error" show-icon :closable="false" />
    <div v-show="state !== 'failed'" v-loading="state === 'starting'" class="view">
      <video ref="video" muted playsinline />
      <div
        class="guide"
        :class="{ on: state === 'scanning' }"
        :style="{ width: `${GUIDE.width * 100}%`, height: `${GUIDE.height * 100}%` }"
      />
    </div>
    <div class="status" role="status">
      <template v-if="state === 'scanning'">{{ hint || 'วางบาร์โค้ดหรือ QR ให้อยู่ในกรอบ' }}</template>
      <template v-else-if="state === 'saving'">กำลังบันทึก…</template>
      <slot v-else-if="state === 'paused'" />
    </div>
    <template #footer>
      <el-button size="large" @click="open = false">ปิดกล้อง</el-button>
      <el-button v-if="state === 'failed'" size="large" type="primary" @click="start">ลองใหม่</el-button>
      <el-button v-else size="large" type="primary" :disabled="state !== 'paused'" @click="resume">
        สแกนต่อ
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.mode { margin-bottom: 0.5rem; font-weight: 600; color: var(--color-heading); }
.view { position: relative; height: min(46vh, 340px); overflow: hidden; background: #000; border-radius: var(--radius); }
video { display: block; width: 100%; height: 100%; object-fit: cover; }
.guide {
  position: absolute; inset: 0; margin: auto; border: 3px solid rgba(255, 255, 255, 0.6);
  border-radius: var(--radius); box-shadow: 0 0 0 100vmax rgba(0, 0, 0, 0.4);
}
.guide.on { border-color: #fff; }
.status { min-height: 3rem; margin-top: 0.75rem; }
</style>
