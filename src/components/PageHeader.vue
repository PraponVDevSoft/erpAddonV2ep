<script setup>
defineProps({
  title: { type: String, required: true },
  breadcrumb: { type: Array, default: () => [] }
})
</script>

<template>
  <header class="page-header">
    <el-breadcrumb v-if="breadcrumb.length">
      <el-breadcrumb-item v-for="b in breadcrumb" :key="b">{{ b }}</el-breadcrumb-item>
    </el-breadcrumb>
    <h1>{{ title }}</h1>
  </header>
</template>

<style scoped>
h1 { margin: 0.25rem 0 1rem; font-size: 1.5rem; }
</style>
