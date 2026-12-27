<script setup lang="ts">
import { computed } from 'vue'
import { ElIcon, ElMenuItem, ElSubMenu } from 'element-plus'
import type { MenuRoute } from '@/types/menu'
import { getMenuIcon } from '@/utils/icons'
import { joinPath } from '@/utils/path'

const props = defineProps<{
  menu: MenuRoute
  /** 父级的完整路径 */
  basePath: string
}>()

/** 当前节点的完整路径，作为菜单的 index */
const fullPath = computed(() => joinPath(props.basePath, props.menu.path))
const visibleChildren = computed(() =>
  (props.menu.children ?? []).filter((child) => !child.meta?.hidden),
)
const isGroup = computed(() => visibleChildren.value.length > 0)
</script>

<template>
  <!-- 有可见子节点的渲染成分组 -->
  <ElSubMenu v-if="isGroup" :index="fullPath">
    <template #title>
      <ElIcon v-if="menu.meta?.icon">
        <component :is="getMenuIcon(menu.meta.icon)" />
      </ElIcon>
      <span>{{ menu.meta?.title }}</span>
    </template>
    <LayoutMenuItem
      v-for="child in visibleChildren"
      :key="child.name"
      :menu="child"
      :base-path="fullPath"
    />
  </ElSubMenu>

  <ElMenuItem v-else :index="fullPath">
    <ElIcon v-if="menu.meta?.icon">
      <component :is="getMenuIcon(menu.meta.icon)" />
    </ElIcon>
    <template #title>{{ menu.meta?.title }}</template>
  </ElMenuItem>
</template>
