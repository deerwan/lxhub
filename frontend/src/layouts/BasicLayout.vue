<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useAccessStore } from '@/stores/access'
import { useAppStore } from '@/stores/app'
import LayoutHeader from './components/LayoutHeader.vue'
import LayoutSidebar from './components/LayoutSidebar.vue'

const appStore = useAppStore()
const accessStore = useAccessStore()
const route = useRoute()
const { sidebarMenus, cachedViews } = storeToRefs(accessStore)
const { isMobile, sidebarCollapsed } = storeToRefs(appStore)

// 小屏点击菜单后收起抽屉，避免遮罩挡住新页面
watch(
  () => route.fullPath,
  () => {
    if (isMobile.value) appStore.closeSidebar()
  },
)

// 抽屉打开时按 Esc 关闭，键盘用户也能退出
function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && isMobile.value && !sidebarCollapsed.value) {
    appStore.closeSidebar()
  }
}
onMounted(() => document.addEventListener('keydown', handleKeydown))
onUnmounted(() => document.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <div class="layout" :class="{ 'layout--mobile': isMobile }">
    <LayoutSidebar
      :menus="sidebarMenus"
      :collapsed="sidebarCollapsed"
      :mobile="isMobile"
      @navigate="appStore.closeSidebar()"
    />
    <div
      v-if="isMobile && !sidebarCollapsed"
      class="layout-mask"
      aria-hidden="true"
      @click="appStore.closeSidebar()"
    />
    <div class="layout-body">
      <LayoutHeader />
      <main class="layout-main">
        <router-view v-slot="{ Component, route }">
          <transition name="fade-slide" mode="out-in">
            <keep-alive :include="cachedViews">
              <component :is="Component" :key="route.name" />
            </keep-alive>
          </transition>
        </router-view>
      </main>
    </div>
  </div>
</template>

<style scoped>
.layout {
  display: flex;
  height: 100%;
}
/* 小屏抽屉：侧栏脱离文档流，遮罩盖住内容区，点遮罩关闭 */
.layout--mobile .layout-body {
  width: 100%;
}
.layout-mask {
  position: fixed;
  z-index: 1000;
  inset: 0;
  background-color: rgb(0 0 0 / 45%);
}
.layout-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}
.layout-main {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 16px;
}
</style>
