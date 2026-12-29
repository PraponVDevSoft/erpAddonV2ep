// เสียงเตือนตอนสแกนไม่ผ่าน: beep ตามจำนวนครั้งที่กำหนด (Web Audio ไม่ต้องใช้ไฟล์เสียง)
let ctx

export function beepWarning(times = 3) {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)()
    const t0 = ctx.currentTime
    for (let i = 0; i < times; i++) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'square'
      osc.frequency.value = 880
      gain.gain.value = 0.15
      osc.connect(gain).connect(ctx.destination)
      osc.start(t0 + i * 0.25)
      osc.stop(t0 + i * 0.25 + 0.15)
    }
  } catch {
    // เบราว์เซอร์ไม่รองรับเสียง: ยังมี popup แจ้งเตือนอยู่
  }
}
