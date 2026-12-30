import { onScopeDispose, ref } from 'vue'

// จุดตัดขนาดจอของแอป (ค่าเดียวกับ @media ใน CSS)
export const COMPACT = '(max-width: 1023px)' // มือถือ + แท็บเล็ตแนวตั้ง
export const PHONE = '(max-width: 700px)'
export const TOUCH = '(pointer: coarse)' // มือถือ แท็บเล็ต เครื่อง handheld

// ค่า true/false ตามขนาดจอ ใช้กับ component ที่รับจำนวนคอลัมน์เป็น prop (CSS media query อย่างเดียวไม่พอ)
export function useMediaQuery(query) {
  const mql = window.matchMedia(query)
  const matches = ref(mql.matches)
  const update = () => (matches.value = mql.matches)
  mql.addEventListener('change', update)
  onScopeDispose(() => mql.removeEventListener('change', update))
  return matches
}
