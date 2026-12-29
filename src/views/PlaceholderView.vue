<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const title = computed(() => String(route.meta.title ?? ''))
const breadcrumb = computed(() => (route.meta.breadcrumb as string[] | undefined) ?? [])
</script>

<template>
  <main class="page">
    <p v-if="breadcrumb.length" class="breadcrumb">{{ breadcrumb.join(' / ') }}</p>
    <h1>{{ title }}</h1>
    <p class="note">หน้านี้อยู่ระหว่างพัฒนา</p>
  </main>
</template>

<style scoped>
.breadcrumb {
  color: var(--color-text);
  opacity: 0.6;
  font-size: 0.85rem;
}

h1 {
  margin: 0.25rem 0 1rem;
  color: var(--color-heading);
  font-size: 1.6rem;
  font-weight: 600;
}

.note {
  padding: 1.5rem;
  border: 1px dashed var(--color-border-hover);
  border-radius: 8px;
  opacity: 0.75;
}
</style>
