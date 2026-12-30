<script setup>
import { ref, watch } from 'vue'
import { applyDataset } from '../theme.js'
import { login } from '../api.js'
import { Lock, User } from '@element-plus/icons-vue'
import LogoWip from './LogoWip.vue'

const emit = defineEmits(['success'])
const username = ref('')
const password = ref('')
// ชุดข้อมูลที่จะเชื่อมต่อ จำค่าที่เลือกล่าสุดไว้ในเครื่องนี้
const datasets = [
  { value: '1', label: '1' },
  { value: '2', label: '2' },
  { value: 'training', label: 'Training' }
]
let saved = 'training'
try {
  saved = localStorage.getItem('dataset') || 'training'
} catch {}
const dataset = ref(datasets.some((d) => d.value === saved) ? saved : 'training')
const error = ref('')
const busy = ref(false)

// เปลี่ยนสีหน้า login ทันทีที่เลือกชุดข้อมูล
watch(dataset, applyDataset, { immediate: true })

async function submit() {
  error.value = ''
  if (!username.value.trim() || !password.value) {
    error.value = 'กรุณากรอก Username และ Password'
    return
  }
  busy.value = true
  try {
    const { user } = await login(username.value.trim(), password.value, dataset.value)
    try {
      localStorage.setItem('dataset', dataset.value)
    } catch {}
    password.value = ''
    emit('success', user)
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <el-card class="login" shadow="always">
    <LogoWip class="login-logo" />
    <h1>ERP Add-on</h1>
    <el-form label-position="top" size="large" @submit.prevent="submit">
      <el-form-item label="Username">
        <el-input v-model="username" :prefix-icon="User" autocomplete="username" autofocus />
      </el-form-item>
      <el-form-item label="Password">
        <el-input
          v-model="password"
          type="password"
          show-password
          :prefix-icon="Lock"
          autocomplete="current-password"
        />
      </el-form-item>
      <el-form-item label="เลือกชุดข้อมูล">
        <el-radio-group v-model="dataset">
          <el-radio v-for="d in datasets" :key="d.value" :value="d.value">{{ d.label }}</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" class="error" />
      <el-button type="primary" native-type="submit" :loading="busy" class="submit">
        {{ busy ? 'Signing in…' : 'Sign in' }}
      </el-button>
    </el-form>
  </el-card>
  <footer class="login-footer">โปรแกรม erp_addon Version 2.0</footer>
</template>

<style scoped>
.login {
  width: min(380px, calc(100vw - 32px));
  margin: 0 auto;
  border-top: 4px solid var(--color-primary);
  position: relative;
  top: 8vh;
  border-radius: var(--radius-card);
}
.login-logo { width: 180px; margin: 0 auto 4px; }
h1 { margin: 0 0 12px; font-size: 1.5rem; text-align: center; }
.error { margin-bottom: 16px; }
.submit { width: 100%; }
.login-footer {
  position: fixed; left: 0; right: 0; bottom: 0; padding: 12px 16px;
  text-align: center; font-size: 0.85rem; color: var(--color-text-muted);
}
</style>
