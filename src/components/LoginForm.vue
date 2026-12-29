<script setup>
import { ref, watch } from 'vue'
import { applyDataset } from '../theme.js'
import { login } from '../api.js'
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
  <form class="login" @submit.prevent="submit">
    <LogoWip class="login-logo" />
    <h1>ERP Add-on</h1>
    <label>
      Username
      <input v-model="username" autocomplete="username" autofocus required />
    </label>
    <label>
      Password
      <input v-model="password" type="password" autocomplete="current-password" required />
    </label>
    <fieldset class="datasets">
      <legend>เลือกชุดข้อมูล</legend>
      <label v-for="d in datasets" :key="d.value" class="radio">
        <input v-model="dataset" type="radio" name="dataset" :value="d.value" />
        {{ d.label }}
      </label>
    </fieldset>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <button type="submit" :disabled="busy">{{ busy ? 'Signing in…' : 'Sign in' }}</button>
  </form>
  <footer class="login-footer">โปรแกรม erp_addon Version 2.0</footer>
</template>

<style scoped>
.login {
  width: min(360px, calc(100vw - 32px));
  margin: 14vh auto 0;
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  text-align: left;
  background: var(--color-background-soft);
  border: 1px solid var(--color-border);
  border-top: 4px solid var(--color-primary);
  border-radius: 12px;
  box-shadow: var(--shadow-md);
}
.login-footer {
  position: fixed; left: 0; right: 0; bottom: 0; padding: 12px 16px;
  text-align: center; font-size: 0.85rem; color: var(--color-text-muted);
}
.datasets { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 18px; border: 0; padding: 0; margin: 0; }
.datasets legend { float: left; margin-right: 14px; font-size: 0.9rem; color: var(--color-text); }
.datasets .radio { flex-direction: row; align-items: center; gap: 6px; cursor: pointer; }
.login-logo { width: 180px; margin: 0 auto -4px; }
h1 { margin: 0 0 6px; font-size: 1.5rem; text-align: center; }
label { display: flex; flex-direction: column; gap: 6px; font-size: 0.9rem; color: var(--color-text); }
input { padding: 10px 12px; font-size: 1rem; }
button {
  padding: 11px; font-size: 1rem; font-weight: 500; cursor: pointer; border: 0;
  border-radius: var(--radius); background: var(--color-primary); color: #fff;
  transition: background-color 0.15s;
}
button:hover:not(:disabled) { background: var(--color-primary-hover); }
button:disabled { opacity: 0.6; cursor: default; }
.error { margin: 0; color: var(--color-danger); font-size: 0.9rem; }
</style>
