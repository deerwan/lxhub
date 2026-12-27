<script setup lang="ts">
import { ref, type Component } from 'vue'
import { Monitor, Moon, Setting, Sunny } from '@element-plus/icons-vue'
import { ElButton, ElDrawer, ElIcon } from 'element-plus'
import { useAppStore, type ThemeMode } from '@/stores/app'

interface ThemeOption {
  value: ThemeMode
  label: string
  icon: Component
}

const options: ThemeOption[] = [
  { value: 'light', label: '浅色', icon: Sunny },
  { value: 'dark', label: '深色', icon: Moon },
  { value: 'auto', label: '自动', icon: Monitor },
]

const appStore = useAppStore()
const visible = ref(false)
</script>

<template>
  <ElButton text circle aria-label="设置" @click="visible = true">
    <ElIcon :size="18"><Setting /></ElIcon>
  </ElButton>

  <ElDrawer v-model="visible" title="系统配置" direction="rtl" size="280px">
    <div class="settings-section">
      <p class="settings-section__title">整体风格</p>
      <div class="theme-switch" role="radiogroup" aria-label="整体风格">
        <button
          v-for="option in options"
          :key="option.value"
          type="button"
          class="theme-switch__item"
          :class="{ 'theme-switch__item--active': appStore.themeMode === option.value }"
          role="radio"
          :aria-checked="appStore.themeMode === option.value"
          @click="appStore.setThemeMode(option.value)"
        >
          <ElIcon :size="16"><component :is="option.icon" /></ElIcon>
          <span>{{ option.label }}</span>
        </button>
      </div>
    </div>
  </ElDrawer>
</template>

<style scoped>
.settings-section__title {
  margin: 0 0 12px;
  color: var(--el-text-color-primary);
  font-size: 14px;
  font-weight: 500;
}

.theme-switch {
  display: flex;
  gap: 2px;
  padding: 2px;
  background-color: var(--el-fill-color-light);
  border-radius: 6px;
}

.theme-switch__item {
  display: flex;
  flex: 1;
  gap: 6px;
  align-items: center;
  justify-content: center;
  min-height: 30px;
  padding: 0 8px;
  color: var(--el-text-color-regular);
  font-size: 13px;
  background-color: transparent;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition:
    color 0.15s,
    background-color 0.15s,
    box-shadow 0.15s;
}

.theme-switch__item:hover {
  color: var(--el-color-primary);
}

.theme-switch__item--active {
  color: var(--el-color-primary);
  background-color: var(--el-bg-color);
  box-shadow: 0 1px 2px rgb(0 0 0 / 12%);
}
</style>
