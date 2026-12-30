<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'
import SidebarMenuItem from './SidebarMenuItem.vue'
import LogoWip from './LogoWip.vue'
import { menu } from '@/menu'
import { cameraButton } from '@/settings.js'
import { TOUCH, useMediaQuery } from '@/useMediaQuery.js'

const route = useRoute()
const touch = useMediaQuery(TOUCH)
</script>

<template>
  <div class="sidebar">
    <RouterLink to="/" class="brand" aria-label="ERP Add-on หน้าแรก">
      <span class="plate"><LogoWip /></span>
      <span>ERP Add-on</span>
    </RouterLink>
    <el-scrollbar class="nav">
      <nav aria-label="เมนูหลัก">
        <!-- router: index ของเมนูคือ path, กลุ่มที่มีหน้าปัจจุบันจะเปิดเอง -->
        <el-menu router :default-active="route.path" class="menu">
          <SidebarMenuItem v-for="item in menu" :key="item.label" :item="item" />
        </el-menu>
      </nav>
    </el-scrollbar>
    <label v-if="touch" class="setting">
      แสดงปุ่มกล้อง
      <el-switch v-model="cameraButton" />
    </label>
  </div>
</template>

<style scoped>
.sidebar {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: var(--sidebar-bg);
  color: var(--sidebar-text);
}

.brand {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.9rem 1.25rem;
  border-bottom: 1px solid var(--sidebar-border);
  color: var(--sidebar-text-strong);
  font-size: 1.1rem;
  font-weight: 600;
  letter-spacing: 0.02em;
}

/* โลโก้สีน้ำเงินเข้ม วางบนแผ่นขาวเพื่อให้เห็นชัดบนพื้น sidebar สีเข้ม */
.plate {
  flex: 0 0 76px;
  padding: 6px 8px;
  background: #fff;
  border-radius: 8px;
}

.nav {
  flex: 1;
  min-height: 0;
}

.setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 1.25rem;
  border-top: 1px solid var(--sidebar-border);
}

.menu {
  --el-menu-bg-color: transparent;
  --el-menu-text-color: var(--sidebar-text);
  --el-menu-hover-text-color: var(--sidebar-text-strong);
  --el-menu-hover-bg-color: var(--sidebar-hover);
  --el-menu-active-color: var(--sidebar-text-strong);
  --el-menu-base-level-padding: 12px;
  --el-menu-level-padding: 16px;
  padding: 0.75rem;
  border-right: 0;
}

/* ชื่อเมนูภาษาไทยยาว: ให้ขึ้นบรรทัดใหม่แทนการถูกตัด */
.menu :deep(.el-menu-item),
.menu :deep(.el-sub-menu__title) {
  height: auto;
  min-height: 42px;
  padding-top: 8px;
  padding-bottom: 8px;
  border-radius: 6px;
  line-height: 1.4;
  white-space: normal;
}

.menu :deep(.el-sub-menu__title) {
  padding-right: 32px;
}

.menu :deep(.el-menu-item.is-active) {
  background-color: var(--sidebar-accent-soft);
  box-shadow: inset 3px 0 0 var(--sidebar-accent);
}
</style>
