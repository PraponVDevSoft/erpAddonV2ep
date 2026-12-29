import { onScopeDispose, ref } from 'vue'

// ค่า true/false ตามขนาดจอ ใช้กับ component ที่รับจำนวนคอลัมน์เป็น prop (CSS media query อย่างเดียวไม่พอ)
export function useMediaQuery(query) {
  const mql = window.matchMedia(query)
  const matches = ref(mql.matches)
  const update = () => (matches.value = mql.matches)
  mql.addEventListener('change', update)
  onScopeDispose(() => mql.removeEventListener('change', update))
  return matches
}
