<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMenu, ElScrollbar } from 'element-plus'
import { appConfig } from '@/config'
import type { MenuRoute } from '@/types/menu'
import { joinPath } from '@/utils/path'
import LayoutMenuItem from './LayoutMenuItem.vue'

const props = defineProps<{
  menus: MenuRoute[]
  collapsed: boolean
  mobile?: boolean
}>()

const emit = defineEmits<{ navigate: [] }>()

/** 小屏抽屉里始终展开完整菜单，不使用桌面端的窄条折叠态 */
const menuCollapsed = computed(() => !props.mobile && props.collapsed)

const route = useRoute()
const router = useRouter()

/** 外链节点的完整路径 → 地址。点击这类菜单时不在应用内跳转 */
const externalLinks = computed(() => {
  const links = new Map<string, string>()
  const walk = (nodes: MenuRoute[], base: string) => {
    for (const node of nodes) {
      const fullPath = joinPath(base, node.path)
      if (node.meta?.link) links.set(fullPath, node.meta.link)
      if (node.children) walk(node.children, fullPath)
    }
  }
  walk(props.menus, '')
  return links
})

function handleSelect(index: string) {
  // 点击菜单就关抽屉：外链、当前激活项都不会触发路由变化，不能只靠路由 watch
  emit('navigate')
  const link = externalLinks.value.get(index)
  if (link) {
    window.open(link, '_blank', 'noopener,noreferrer')
    return
  }
  router.push(index)
}
</script>

<template>
  <aside
    class="sidebar"
    :class="{
      'sidebar--collapsed': collapsed,
      'sidebar--mobile': mobile,
      'sidebar--open': mobile && !collapsed,
    }"
  >
    <router-link class="sidebar-logo" to="/" @click="emit('navigate')">
      <img class="sidebar-logo__image" src="/favicon.svg" alt="" />
      <h1 class="sidebar-logo__title">{{ appConfig.title }}</h1>
    </router-link>
    <ElScrollbar class="sidebar-scroll">
      <ElMenu
        class="sidebar-menu"
        popper-class="sidebar-menu-popper"
        :default-active="route.path"
        :collapse="menuCollapsed"
        :collapse-transition="false"
        unique-opened
        @select="handleSelect"
      >
        <LayoutMenuItem v-for="menu in menus" :key="menu.name" :menu="menu" base-path="" />
      </ElMenu>
    </ElScrollbar>
  </aside>
</template>

<style scoped>
.sidebar {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: var(--app-sidebar-width);
  overflow: hidden;
  background-color: var(--app-sidebar-bg);
  border-right: 1px solid var(--app-sidebar-border);
  transition:
    width 0.2s,
    background-color 0.2s;
}
.sidebar--collapsed {
  width: var(--app-sidebar-collapsed-width);
}
.sidebar--mobile {
  position: fixed;
  z-index: 1001;
  top: 0;
  bottom: 0;
  left: 0;
  width: var(--app-sidebar-width);
  transform: translateX(-100%);
  transition: transform 0.25s ease;
}
.sidebar--mobile.sidebar--open {
  transform: translateX(0);
}
.sidebar-logo {
  display: flex;
  flex-shrink: 0;
  gap: 10px;
  align-items: center;
  height: var(--app-header-height);
  padding: 0 16px;
  overflow: hidden;
  color: var(--app-sidebar-logo-color);
  text-decoration: none;
  white-space: nowrap;
  transition: color 0.2s;
}
.sidebar-logo__image {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
}
.sidebar-logo__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}
.sidebar--collapsed .sidebar-logo__title {
  visibility: hidden;
}
.sidebar-scroll {
  flex: 1;
  min-height: 0;
}
.sidebar-menu {
  border-right: none;
}
</style>
