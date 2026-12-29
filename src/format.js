export const fmt = (n, d = 2) =>
  n == null ? '' : Number(n).toLocaleString('th-TH', { maximumFractionDigits: d })

export const fmtDate = (s) => (s ? new Date(s).toLocaleDateString('th-TH') : '')

const STATUS = {
  DR: { text: 'Drafted', type: 'warning' },
  CO: { text: 'Completed', type: 'success' },
  IP: { text: 'In Progress', type: 'primary' },
  CL: { text: 'Closed', type: 'info' },
  RE: { text: 'Reversed', type: 'info' }
}
export const statusText = (s) => STATUS[s]?.text ?? s
export const statusType = (s) => STATUS[s]?.type ?? 'info'
