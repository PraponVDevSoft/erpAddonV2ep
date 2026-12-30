<script setup>
import { onMounted, ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { Menu as MenuIcon, SwitchButton } from '@element-plus/icons-vue'
import { logout, me } from './api.js'
import LoginForm from './components/LoginForm.vue'
import AppSidebar from './components/AppSidebar.vue'
import { applyDataset } from './theme.js'
import { COMPACT, useMediaQuery } from './useMediaQuery.js'

const user = ref(null)
const checking = ref(true)
// มือถือและแท็บเล็ตแนวตั้ง: เมนูด้านข้างเป็น drawer เพื่อให้พื้นที่กับหน้าสแกน
const isCompact = useMediaQuery(COMPACT)
const menuOpen = ref(false)

// หลัง login ใช้ธีมของชุดข้อมูลที่ผู้ใช้เข้าอยู่ (รวมกรณีรีเฟรชหน้าตอน session ยังอยู่)
watch(user, (u) => u && applyDataset(u.dataset))

const route = useRoute()
watch([() => route.fullPath, isCompact], () => (menuOpen.value = false))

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
  <div v-if="checking" v-loading="true" class="checking" />
  <LoginForm v-else-if="!user" @success="user = $event" />
  <el-container v-else class="layout">
    <el-aside v-if="!isCompact" width="260px" class="side"><AppSidebar /></el-aside>
    <el-drawer
      v-else
      v-model="menuOpen"
      direction="ltr"
      size="min(260px, 85vw)"
      :with-header="false"
      title="เมนู"
      body-class="drawer-body"
    >
      <AppSidebar />
    </el-drawer>

    <el-container direction="vertical" class="content">
      <el-header height="auto" class="topbar">
        <el-button
          v-if="isCompact"
          :icon="MenuIcon"
          aria-label="เมนู"
          :aria-expanded="menuOpen"
          @click="menuOpen = true"
        />
        <!-- จอเล็ก: ชุดข้อมูลขึ้นก่อน เพราะข้อความท้ายบรรทัดอาจถูกตัด -->
        <span v-if="isCompact" class="who">
          ชุด <strong>{{ user.datasetLabel }}</strong> · {{ user.name }}
        </span>
        <span v-else class="who">
          Signed in as <strong>{{ user.name }}</strong> ({{ user.username }}) · ชุดข้อมูล
          <strong>{{ user.datasetLabel }}</strong>
        </span>
        <el-button type="primary" plain :icon="SwitchButton" @click="signOut">Sign out</el-button>
      </el-header>
      <RouterView :key="$route.path" />
    </el-container>
  </el-container>
</template>

<style scoped>
.checking { min-height: 100vh; }
.layout { min-height: 100vh; }
.side { position: sticky; top: 0; height: 100vh; overflow: hidden; }
.content { min-width: 0; }
.topbar {
  display: flex; align-items: center; gap: 0.75rem;
  padding: 12px 24px; background: var(--color-background-soft);
  border-bottom: 1px solid var(--color-border); box-shadow: var(--shadow-sm);
}
.who { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* จอเล็ก: แถบบนเลื่อนตามหน้า ให้ช่องสแกนเป็นส่วนที่ตรึงไว้แทน (ดู ScanPage) */
@media (max-width: 1023px) {
  .topbar { padding: 8px 12px; }
}
</style>

<style>
/* drawer ถูก teleport ไปที่ body จึงใช้ scoped ไม่ได้ */
.el-drawer__body.drawer-body { padding: 0; }
</style>
