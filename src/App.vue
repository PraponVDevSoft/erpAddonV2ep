<script setup>
import { onMounted, ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { logout, me } from './api.js'
import LoginForm from './components/LoginForm.vue'
import AppSidebar from './components/AppSidebar.vue'
import { applyDataset } from './theme.js'

const user = ref(null)
const checking = ref(true)
const menuOpen = ref(false) // ใช้เฉพาะจอเล็ก: เมนูด้านข้างเป็น drawer

// หลัง login ใช้ธีมของชุดข้อมูลที่ผู้ใช้เข้าอยู่ (รวมกรณีรีเฟรชหน้าตอน session ยังอยู่)
watch(user, (u) => u && applyDataset(u.dataset))

const route = useRoute()
watch(() => route.path, () => (menuOpen.value = false))

onMounted(async () => {
  try {
    user.value = (await me()).user
  } catch {
    user.value = null
  } finally {
    checking.value = false
  }
})

async function signOut() {
  await logout()
  user.value = null
  menuOpen.value = false
}
</script>

<template>
  <p v-if="checking">Loading…</p>
  <LoginForm v-else-if="!user" @success="user = $event" />
  <div v-else class="layout">
    <AppSidebar class="side" :class="{ open: menuOpen }" />
    <div v-if="menuOpen" class="scrim" @click="menuOpen = false" />
    <div class="content">
      <header>
        <button
          type="button"
          class="burger"
          aria-label="เมนู"
          :aria-expanded="menuOpen"
          @click="menuOpen = !menuOpen"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
        <span class="who">Signed in as <strong>{{ user.name }}</strong> ({{ user.username }}) · ชุดข้อมูล
          <strong>{{ user.datasetLabel }}</strong></span>
        <button type="button" @click="signOut">Sign out</button>
      </header>
      <RouterView :key="$route.path" />
    </div>
  </div>
</template>

<style scoped>
.layout { display: flex; min-height: 100vh; }
.side { width: 260px; flex: none; position: sticky; top: 0; height: 100vh; }
.content { flex: 1; min-width: 0; text-align: left; }
header {
  display: flex; justify-content: space-between; align-items: center; gap: 0.75rem;
  padding: 12px 24px; background: var(--color-background-soft);
  border-bottom: 1px solid var(--color-border); box-shadow: var(--shadow-sm);
}
.who { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
button {
  cursor: pointer; padding: 6px 14px; color: var(--color-primary);
  background: var(--color-primary-soft); border: 1px solid transparent;
  border-radius: var(--radius); transition: background-color 0.15s;
}
button:hover { background: #d3e5ff; }
.burger { display: none; padding: 6px 8px; line-height: 0; }
.burger svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
.scrim { display: none; }

/* มือถือ/แท็บเล็ตแนวตั้ง: เมนูซ่อนเป็น drawer เปิดด้วยปุ่ม ☰ */
@media (max-width: 767px) {
  .side {
    position: fixed; top: 0; left: 0; z-index: 50; height: 100%;
    max-width: 85vw; transform: translateX(-100%); transition: transform 0.2s ease;
  }
  .side.open { transform: none; box-shadow: var(--shadow-md); }
  .scrim { display: block; position: fixed; inset: 0; z-index: 40; background: rgba(15, 35, 66, 0.5); }
  .burger { display: inline-block; }
  header { padding: 10px 12px; position: sticky; top: 0; z-index: 30; }
}
</style>
