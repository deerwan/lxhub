import {
  Cpu,
  DataBoard,
  Download,
  Files,
  Folder,
  Menu,
  Operation,
  Setting,
  Timer,
} from '@element-plus/icons-vue'
import type { Component } from 'vue'

/**
 * 菜单图标表：key 是 meta.icon 的取值，后端只需要传字符串。
 * 需要新图标时在这里登记一行，图标名见 https://element-plus.org/zh-CN/component/icon.html
 */
const menuIcons: Record<string, Component> = {
  dashboard: DataBoard,
  files: Files,
  folder: Folder,
  operation: Operation,
  setting: Setting,
  timer: Timer,
  cpu: Cpu,
  download: Download,
}

/** 取菜单图标，没登记过的名字回退到通用图标 */
export function getMenuIcon(name?: string): Component {
  return (name && menuIcons[name]) || Menu
}
