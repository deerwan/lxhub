<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowDown, Expand, Fold, SwitchButton } from '@element-plus/icons-vue'
import {
  ElAvatar,
  ElButton,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElIcon,
  ElTooltip,
} from 'element-plus'
import { storeToRefs } from 'pinia'
import { useAppStore } from '@/stores/app'
import { logout } from '@/stores/session'
import { useUserStore } from '@/stores/user'
import LayoutBreadcrumb from './LayoutBreadcrumb.vue'
import LayoutSettings from './LayoutSettings.vue'

const router = useRouter()
const appStore = useAppStore()
const userStore = useUserStore()
const { sidebarCollapsed } = storeToRefs(appStore)
const { userInfo } = storeToRefs(userStore)

const displayName = computed(() => userInfo.value?.nickname || userInfo.value?.username || '')
const initial = computed(() => displayName.value.slice(0, 1).toUpperCase())

function handleCommand(command: string | number | object) {
  if (command === 'logout') logout(router)
}
</script>

<template>
  <header class="header">
    <div class="header-left">
      <ElTooltip :content="sidebarCollapsed ? '展开菜单' : '收起菜单'" placement="bottom">
        <ElButton
          text
          circle
          class="header-trigger"
          :aria-label="sidebarCollapsed ? '展开菜单' : '收起菜单'"
          @click="appStore.toggleSidebar()"
        >
          <ElIcon :size="18">
            <Expand v-if="sidebarCollapsed" />
            <Fold v-else />
          </ElIcon>
        </ElButton>
      </ElTooltip>

      <LayoutBreadcrumb />
    </div>

    <div class="header-actions">
      <ElDropdown trigger="click" @command="handleCommand">
        <span class="header-user">
          <ElAvatar :size="30" :src="userInfo?.avatar">{{ initial }}</ElAvatar>
          <span class="header-user__name">{{ displayName }}</span>
          <ElIcon><ArrowDown /></ElIcon>
        </span>
        <template #dropdown>
          <ElDropdownMenu>
            <ElDropdownItem command="logout">
              <ElIcon><SwitchButton /></ElIcon>
              退出登录
            </ElDropdownItem>
          </ElDropdownMenu>
        </template>
      </ElDropdown>

      <LayoutSettings />
    </div>
  </header>
</template>

<style scoped>
.header {
  display: flex;
  flex-shrink: 0;
  gap: 12px;
  align-items: center;
  height: var(--app-header-height);
  padding: 0 16px;
  background-color: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-light);
}
/* 左侧组允许收缩，面包屑才有空间做省略；右侧操作区固定不收缩 */
.header-left {
  display: flex;
  flex: 1;
  gap: 12px;
  align-items: center;
  min-width: 0;
}
.header-trigger {
  flex-shrink: 0;
  margin-left: -8px;
}
.header-actions {
  display: flex;
  flex-shrink: 0;
  gap: 4px;
  align-items: center;
}
.header-user {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 0 8px;
  color: var(--el-text-color-regular);
  cursor: pointer;
  outline: none;
}
.header-user__name {
  font-size: 14px;
  white-space: nowrap;
}

/* 窄屏渐进收起：768px 以下隐藏用户名，只留头像和下拉箭头 */
@media (max-width: 768px) {
  .header-user__name {
    display: none;
  }
}
</style>
