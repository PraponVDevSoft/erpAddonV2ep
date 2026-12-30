import { ref, watch } from 'vue'

// ค่าที่ผู้ใช้เลือกไว้ จำเฉพาะในเครื่องนี้
function stored(key, initial) {
  const value = ref(initial)
  try {
    value.value = JSON.parse(localStorage.getItem(key)) ?? initial
  } catch {}
  watch(value, (v) => {
    try {
      localStorage.setItem(key, JSON.stringify(v))
    } catch {}
  })
  return value
}

// ปุ่มสแกนด้วยกล้องในหน้าสแกน (เครื่อง handheld ปิดได้ เพื่อไม่ให้เกะกะ)
export const cameraButton = stored('cameraButton', true)
