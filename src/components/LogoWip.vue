<script setup>
import logo from '@/assets/logo-wip.png'
</script>

<template>
  <!-- ตัดขอบขาวรอบโลโก้ออกด้วย viewBox (ไฟล์ต้นฉบับ 842x595 มีที่ว่างรอบๆ มาก) -->
  <svg class="logo" viewBox="60 95 720 410" role="img" aria-label="WIP" preserveAspectRatio="xMidYMid meet">
    <image :href="logo" width="842" height="595" />
  </svg>
</template>

<style scoped>
.logo { display: block; width: 100%; height: auto; }
</style>
