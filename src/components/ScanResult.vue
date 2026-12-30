<script setup>
import { fmt } from '@/format.js'

defineProps({
  result: { type: Object, default: null }, // { code, qty, count, target }
  error: { type: String, default: '' }
})
</script>

<template>
  <p v-if="error" class="result bad" role="alert">{{ error }}</p>
  <p
    v-else-if="result"
    class="result scan-ok"
    :class="{ bad: result.target != null && result.count > result.target }"
    role="status"
  >
    <span class="result-code">{{ result.code }}</span>
    <span class="result-count">
      <strong>{{ fmt(result.count) }}</strong>
      <template v-if="result.target != null"> / {{ fmt(result.target) }}</template>
      <small> (+{{ result.qty }})</small>
    </span>
  </p>
</template>

<style scoped>
.result { display: flex; align-items: baseline; justify-content: space-between; gap: 0.75rem; color: var(--color-success); }
.result.bad { color: var(--color-danger); }
.result-code { min-width: 0; font-size: 1.15rem; font-weight: 600; overflow-wrap: anywhere; }
.result-count { flex: none; font-size: 1.25rem; font-variant-numeric: tabular-nums; }
.result-count strong { font-size: 1.9rem; line-height: 1.1; color: inherit; }
</style>
