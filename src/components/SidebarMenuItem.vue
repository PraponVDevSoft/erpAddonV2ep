<script setup lang="ts">
import type { MenuItem } from '@/menu'

defineProps<{ item: MenuItem }>()
</script>

<template>
  <el-sub-menu v-if="item.children?.length" :index="item.label">
    <template #title>
      <el-icon v-if="item.icon"><component :is="item.icon" /></el-icon>
      <span>{{ item.label }}</span>
    </template>
    <SidebarMenuItem v-for="child in item.children" :key="child.path ?? child.label" :item="child" />
  </el-sub-menu>
  <el-menu-item v-else :index="item.path ?? '/'">
    <el-icon v-if="item.icon"><component :is="item.icon" /></el-icon>
    <template #title>{{ item.label }}</template>
  </el-menu-item>
</template>
