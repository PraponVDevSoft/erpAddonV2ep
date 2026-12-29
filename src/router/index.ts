import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import { menu, type MenuItem } from '../menu'

// แปลงเมนูทุกชั้นเป็น route พร้อมเก็บชื่อกลุ่มแม่ไว้ใช้ทำ breadcrumb
function menuRoutes(items: MenuItem[], parents: string[] = []): RouteRecordRaw[] {
  return items.flatMap((item) => {
    const own: RouteRecordRaw[] = item.path
      ? [
          {
            path: item.path,
            component: () => import('../views/PlaceholderView.vue'),
            meta: { title: item.label, breadcrumb: parents },
          },
        ]
      : []
    return [...own, ...menuRoutes(item.children ?? [], [...parents, item.label])]
  })
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    // หน้าจริงต้องมาก่อน route placeholder ที่สร้างจากเมนู (path ซ้ำจะใช้ตัวแรก)
    // ทั้งสองหน้าใช้ MoScanView เดียวกัน ต่างกันที่คอลัมน์ที่นับ (counter 1 = qtycount1, 2 = qtycount2)
    {
      path: '/incoming/sm-issue-mo',
      component: () => import('../views/MoScanView.vue'),
      props: { title: 'SM-ตรวจจ่ายวัตถุดิบ ตามใบสั่งผลิต', group: 'Incoming', counter: 1 },
    },
    {
      path: '/inprocess/ip-receive',
      component: () => import('../views/MoScanView.vue'),
      props: { title: 'IP-ตรวจรับวัตถุดิบ ตามใบสั่งผลิต', group: 'InProcess', counter: 2 },
    },
    {
      path: '/outgoing/sh-delivery',
      component: () => import('../views/ShipmentView.vue'),
    },
    {
      path: '/outgoing/mm-transfer',
      component: () => import('../views/MovementView.vue'),
    },
    {
      path: '/incoming/sm-issue',
      component: () => import('../views/MovementView.vue'),
      props: { title: 'SM-ตรวจจ่ายวัตถุดิบ ตามใบโอนจ่ายฯ', group: 'Incoming', src: 'mo' },
    },
    {
      path: '/incoming/qa-receive',
      component: () => import('../views/IncomingView.vue'),
    },
    ...menuRoutes(menu).filter(
      (r) =>
        r.path !== '/inprocess/ip-receive' &&
        r.path !== '/incoming/sm-issue-mo' &&
        r.path !== '/outgoing/sh-delivery' &&
        r.path !== '/outgoing/mm-transfer' &&
        r.path !== '/incoming/sm-issue' &&
        r.path !== '/incoming/qa-receive',
    ),
  ],
})

export default router
