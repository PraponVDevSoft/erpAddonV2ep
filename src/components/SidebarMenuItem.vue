<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import type { MenuItem } from '@/menu'

const props = withDefaults(defineProps<{ item: MenuItem; depth?: number }>(), { depth: 0 })

const route = useRoute()
const hasChildren = computed(() => !!props.item.children?.length)
const indent = computed(() => `${0.75 + props.depth * 1.25}rem`)

function containsPath(item: MenuItem, path: string): boolean {
  return item.path === path || (item.children ?? []).some((child) => containsPath(child, path))
}

// กลุ่มที่มีหน้าปัจจุบันอยู่ข้างใน จะเปิดค้างไว้อัตโนมัติ
const isActiveBranch = computed(() => hasChildren.value && containsPath(props.item, route.path))
const open = ref(isActiveBranch.value)
watch(isActiveBranch, (active) => {
  if (active) open.value = true
})
</script>

<template>
  <li>
    <button
      v-if="hasChildren"
      type="button"
      class="menu-link"
      :class="{ 'is-branch-active': isActiveBranch }"
      :style="{ paddingLeft: indent }"
      :aria-expanded="open"
      @click="open = !open"
    >
      <svg v-if="item.icon" class="icon" viewBox="0 0 24 24" aria-hidden="true">
        <path :d="item.icon" />
      </svg>
      <span class="label">{{ item.label }}</span>
      <svg class="chevron" :class="{ open }" viewBox="0 0 24 24" aria-hidden="true">
        <path d="m9 6 6 6-6 6" />
      </svg>
    </button>

    <RouterLink
      v-else
      :to="item.path ?? '/'"
      class="menu-link"
      active-class="is-active"
      :style="{ paddingLeft: indent }"
    >
      <svg v-if="item.icon" class="icon" viewBox="0 0 24 24" aria-hidden="true">
        <path :d="item.icon" />
      </svg>
      <span v-else-if="depth > 0" class="dot" aria-hidden="true" />
      <span class="label">{{ item.label }}</span>
    </RouterLink>

    <ul v-if="hasChildren" v-show="open" class="submenu">
      <SidebarMenuItem
        v-for="child in item.children"
        :key="child.path ?? child.label"
        :item="child"
        :depth="depth + 1"
      />
    </ul>
  </li>
</template>

<style scoped>
.menu-link {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  padding: 0.55rem 0.75rem;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--sidebar-text);
  font: inherit;
  font-size: 0.9rem;
  line-height: 1.35;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s,
    color 0.15s;
}

.menu-link:hover {
  background-color: var(--sidebar-hover);
  color: var(--sidebar-text-strong);
}

.menu-link:focus-visible {
  outline: 2px solid var(--sidebar-accent);
  outline-offset: -2px;
}

.menu-link.is-branch-active {
  color: var(--sidebar-text-strong);
}

.menu-link.is-active {
  background-color: var(--sidebar-accent-soft);
  color: var(--sidebar-text-strong);
  box-shadow: inset 3px 0 0 var(--sidebar-accent);
}

.label {
  flex: 1;
  min-width: 0;
}

.icon,
.chevron {
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.icon {
  width: 18px;
  height: 18px;
}

.chevron {
  width: 14px;
  height: 14px;
  opacity: 0.7;
  transition: transform 0.2s;
}

.chevron.open {
  transform: rotate(90deg);
}

.dot {
  flex: none;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background-color: currentColor;
  opacity: 0.5;
}

.menu-link.is-active .dot {
  background-color: var(--sidebar-accent);
  opacity: 1;
}

.submenu {
  margin: 0.15rem 0 0.35rem;
  padding: 0;
  list-style: none;
}
</style>
