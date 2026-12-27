<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { ElBreadcrumb, ElBreadcrumbItem } from 'element-plus'
import { appConfig } from '@/config'
import { useAppStore } from '@/stores/app'

const route = useRoute()
const { isMobile } = storeToRefs(useAppStore())

/** 有标题且未在菜单隐藏的匹配记录 */
const allItems = computed(() =>
  route.matched.filter((record) => record.meta.title && !record.meta.hidden),
)

/** 小屏只显示当前页标题（首页也保留），桌面过滤掉首页因为它由单独的链接显示 */
const items = computed(() =>
  isMobile.value
    ? allItems.value.slice(-1)
    : allItems.value.filter((record) => record.path !== appConfig.homePath),
)
</script>

<template>
  <ElBreadcrumb class="breadcrumb" separator="/">
    <ElBreadcrumbItem v-if="!isMobile" :to="{ path: appConfig.homePath }">首页</ElBreadcrumbItem>
    <ElBreadcrumbItem v-for="item in items" :key="item.path">
      {{ item.meta.title }}
    </ElBreadcrumbItem>
  </ElBreadcrumb>
</template>

<style scoped>
.breadcrumb {
  display: flex;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
}
.breadcrumb :deep(.el-breadcrumb__item) {
  display: flex;
  min-width: 0;
  flex-shrink: 1;
}
.breadcrumb :deep(.el-breadcrumb__inner) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
