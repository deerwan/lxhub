import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  const apiBaseUrl = env.VITE_API_BASE_URL || '/api'
  const proxyTarget = env.VITE_PROXY_TARGET

  return {
    plugins: [vue(), vueDevTools()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      // 在 .env.development 里填写 VITE_PROXY_TARGET 后，接口请求会被转发到 lxhub 后端。
      // /local 与 /export.json 是后端直接暴露的固定文件地址，一并转发
      proxy: proxyTarget
        ? {
            [apiBaseUrl]: { target: proxyTarget, changeOrigin: true },
            '/local': { target: proxyTarget, changeOrigin: true },
            '/export.json': { target: proxyTarget, changeOrigin: true },
          }
        : undefined,
    },
    build: {
      rollupOptions: {
        output: {
          // 把不常变动的运行库拆成独立 chunk，发版后浏览器可以继续命中长缓存。
          // 不拆 element-plus：它按页面懒加载，集中成一块反而会加大首屏体积
          manualChunks(id) {
            if (!id.includes('node_modules')) return
            if (id.includes('/axios/')) return 'axios'
            if (
              id.includes('/vue/') ||
              id.includes('@vue/') ||
              id.includes('vue-router') ||
              id.includes('pinia')
            ) {
              return 'vue-vendor'
            }
            return
          },
        },
      },
    },
  }
})
