<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import PageHeader from '@/components/PageHeader.vue'

const route = useRoute()
const title = computed(() => String(route.meta.title ?? ''))
const breadcrumb = computed(() => (route.meta.breadcrumb as string[] | undefined) ?? [])
</script>

<template>
  <main class="page">
    <PageHeader :title="title" :breadcrumb="breadcrumb" />
    <el-empty description="หน้านี้อยู่ระหว่างพัฒนา" />
  </main>
</template>
