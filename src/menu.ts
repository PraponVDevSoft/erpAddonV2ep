import type { Component } from 'vue'
import { Box, Download, InfoFilled, Search, Van } from '@element-plus/icons-vue'

export interface MenuItem {
  label: string
  // เมนูที่มี path คือหน้าปลายทาง ส่วนเมนูที่มี children คือกลุ่ม
  path?: string
  icon?: Component
  children?: MenuItem[]
}

export const menu: MenuItem[] = [
  {
    label: 'Incoming',
    icon: Download,
    children: [
      { label: 'QA-ตรวจรับวัตถุดิบ', path: '/incoming/qa-receive' },
      { label: 'SM-ตรวจจ่ายวัตถุดิบ ตามใบสั่งผลิต', path: '/incoming/sm-issue-mo' },
      { label: 'SM-ตรวจจ่ายวัตถุดิบ ตามใบโอนจ่ายฯ', path: '/incoming/sm-issue' },
    ],
  },
  {
    label: 'InProcess',
    icon: Box,
    children: [
      { label: 'IP-ตรวจรับวัตถุดิบ ตามใบสั่งผลิต', path: '/inprocess/ip-receive' },
      { label: 'PK-ตรวจรับชิ้นงาน ตามใบสั่งผลิต', path: '/inprocess/pk-receive' },
    ],
  },
  {
    label: 'Outgoing',
    icon: Van,
    children: [
      { label: 'SH-จัดส่งให้ลูกค้า', path: '/outgoing/sh-delivery' },
      { label: 'MM-ขนย้ายระหว่างคลัง', path: '/outgoing/mm-transfer' },
    ],
  },
  {
    label: 'Inquiry',
    path: '/inquiry',
    icon: Search,
  },
  {
    label: 'Information',
    path: '/information',
    icon: InfoFilled,
  },
]
