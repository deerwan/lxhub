<script setup lang="ts">
import { ElConfigProvider } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
</script>

<template>
  <!-- 想换成英文界面，把 locale 换掉或直接去掉 ElConfigProvider -->
  <ElConfigProvider :locale="zhCn">
    <router-view />
  </ElConfigProvider>
</template>
