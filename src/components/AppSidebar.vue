<script setup lang="ts">
import { RouterLink } from 'vue-router'
import SidebarMenuItem from './SidebarMenuItem.vue'
import LogoWip from './LogoWip.vue'
import { menu } from '@/menu'
</script>

<template>
  <aside class="sidebar">
    <RouterLink to="/" class="brand" aria-label="ERP Add-on หน้าแรก">
      <span class="plate"><LogoWip /></span>
      <span class="name">ERP Add-on</span>
    </RouterLink>
    <nav aria-label="เมนูหลัก">
      <ul class="menu">
        <SidebarMenuItem v-for="item in menu" :key="item.label" :item="item" />
      </ul>
    </nav>
  </aside>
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

nav {
  flex: 1;
  overflow-y: auto;
  padding: 0.75rem;
}

.menu {
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
