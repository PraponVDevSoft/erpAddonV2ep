export interface MenuItem {
  label: string
  // เมนูที่มี path คือหน้าปลายทาง ส่วนเมนูที่มี children คือกลุ่ม
  path?: string
  // path data ของไอคอน SVG (viewBox 24x24 แบบ stroke)
  icon?: string
  children?: MenuItem[]
}

export const menu: MenuItem[] = [
  {
    label: 'Incoming',
    icon: 'M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2',
    children: [
      { label: 'QA-ตรวจรับวัตถุดิบ', path: '/incoming/qa-receive' },
      { label: 'SM-ตรวจจ่ายวัตถุดิบ ตามใบสั่งผลิต', path: '/incoming/sm-issue-mo' },
      { label: 'SM-ตรวจจ่ายวัตถุดิบ ตามใบโอนจ่ายฯ', path: '/incoming/sm-issue' },
    ],
  },
  {
    label: 'InProcess',
    icon: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2M4.2 4.2l1.4 1.4m12.8 12.8 1.4 1.4M3 12h2m14 0h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
    children: [
      { label: 'IP-ตรวจรับวัตถุดิบ ตามใบสั่งผลิต', path: '/inprocess/ip-receive' },
      { label: 'PK-ตรวจรับชิ้นงาน ตามใบสั่งผลิต', path: '/inprocess/pk-receive' },
    ],
  },
  {
    label: 'Outgoing',
    icon: 'M3 7h11v9H3zM14 10h4l3 3v3h-7M7.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm10 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z',
    children: [
      { label: 'SH-จัดส่งให้ลูกค้า', path: '/outgoing/sh-delivery' },
      { label: 'MM-ขนย้ายระหว่างคลัง', path: '/outgoing/mm-transfer' },
    ],
  },
  {
    label: 'Inquiry',
    path: '/inquiry',
    icon: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 5 5',
  },
  {
    label: 'Information',
    path: '/information',
    icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v5m0-8h.01',
  },
]
