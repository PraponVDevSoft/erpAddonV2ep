async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...options
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || res.statusText), { status: res.status })
  return data
}

export const login = (username, password, dataset) =>
  request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password, dataset }) })
export const me = () => request('/auth/me')
export const logout = () => request('/auth/logout', { method: 'POST' })
export const listMo = (q = '') => request(`/mo?q=${encodeURIComponent(q)}`)
export const getMo = (id) => request(`/mo/${id}`)
export const listInout = (q = '') => request(`/inout?q=${encodeURIComponent(q)}`)
export const getInout = (id) => request(`/inout/${id}`)
export const scanLine =(lineId, counter) =>
  request(`/mo/lines/${lineId}/scan/${counter}`, { method: 'POST' })
export const scanInoutLine = (lineId, qty) =>
  request(`/inout/lines/${lineId}/scan`, { method: 'POST', body: JSON.stringify({ qty }) })
export const listMovement = (q = '') => request(`/movement?q=${encodeURIComponent(q)}`)
export const getMovement = (id, src = '') => request(`/movement/${id}${src ? `?src=${src}` : ''}`)
export const listIncoming = (q = '') => request(`/incoming?q=${encodeURIComponent(q)}`)
export const getIncoming = (id) => request(`/incoming/${id}`)
export const scanIncomingLine = (lineId, qty) =>
  request(`/incoming/lines/${lineId}/scan`, { method: 'POST', body: JSON.stringify({ qty }) })
export const scanMovementLine =(lineId, qty) =>
  request(`/movement/lines/${lineId}/scan`, { method: 'POST', body: JSON.stringify({ qty }) })
