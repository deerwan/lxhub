import { createApp } from 'vue'
import { createPinia } from 'pinia'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'

// Element Plus 采用全量样式 + 按需引入组件的方式：组件在各个 SFC 里显式 import，JS 会被 tree-shaking
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import 'nprogress/nprogress.css'
import '@/assets/styles/index.css'
import '@/assets/styles/lxhub.css'

import App from './App.vue'
import { requestHooks } from './api/request'
import { appConfig } from './config'
import { permission } from './directives/permission'
import { router } from './router'
import { setupRouterGuard } from './router/guard'
import { resetSession } from './stores/session'

// dayjs 的中文星期、月份等文案
dayjs.locale('zh-cn')

function bootstrap() {
  const app = createApp(App)
  const pinia = createPinia()
  app.use(pinia)

  setupRouterGuard(router)
  app.directive('permission', permission)

  // 登录失效：清空会话并回到登录页
  let isRouterReady = false
  router.isReady().then(() => {
    isRouterReady = true
  })
  requestHooks.onUnauthorized = () => {
    resetSession()
    // 首次导航还没结束时，跳转交给路由守卫处理，避免两次导航互相抢
    if (isRouterReady && router.currentRoute.value.name !== appConfig.loginRouteName) {
      router.replace({
        name: appConfig.loginRouteName,
        query: { redirect: router.currentRoute.value.fullPath },
      })
    }
  }

  app.use(router)
  app.mount('#app')
}

bootstrap()
