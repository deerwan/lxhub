<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Download, Moon, Search, Sunny, UserFilled } from '@element-plus/icons-vue'
import { ElCheckbox, ElIcon, ElOption, ElSelect } from 'element-plus'
import SourceDetail from '@/components/SourceDetail.vue'
import { downloadUrl, exportZipUrl } from '@/api/sources'
import { useSources } from '@/composables/useSources'
import { useStats } from '@/composables/useStats'
import { appConfig } from '@/config'
import { useAppStore } from '@/stores/app'
import { usePrefixStore } from '@/stores/prefix'
import type { Source } from '@/types'
import { copyText } from '@/utils/clipboard'
import { fmtFull, fmtRel } from '@/utils/format'
import { message } from '@/utils/message'
import { withPrefix } from '@/utils/prefix'
import {
  baseName,
  confidenceTip,
  PLAT,
  PROBE_TXT,
  probeKey,
  probeTip,
  STATUS_TXT,
  statusKey,
  type StatusKey,
} from '@/utils/source'

defineOptions({ name: 'Welcome' })

type StatusTabKey = 'all' | 'alive' | 'down' | 'dead' | 'probegood' | 'probebad'

const statusTabs: { key: StatusTabKey; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'alive', label: '可访问' },
  { key: 'down', label: '后端挂' },
  { key: 'dead', label: '失效' },
  { key: 'probegood', label: '实测可用' },
  { key: 'probebad', label: '实测异常' },
]

const STATUS_PILL: Record<StatusKey, 'success' | 'danger' | 'warning' | 'outline'> = {
  ok: 'success',
  dead: 'danger',
  down: 'warning',
  comp: 'outline',
  unk: 'warning',
}

const PROBE_PILL: Record<string, 'success' | 'warning' | 'danger' | 'outline'> = {
  usable: 'success',
  degraded: 'warning',
  'not-loadable': 'danger',
  none: 'outline',
}

const appStore = useAppStore()
const prefix = usePrefixStore()
const { rows, loading, q, statusFilter, typeFilter, statusCounts, load, openDetail } = useSources()
const { stats, loadStats } = useStats()

const title = computed(() => appConfig.title)
const logoUrl = `${import.meta.env.BASE_URL}favicon.svg`
const searchInput = ref<HTMLInputElement | null>(null)

const dlgVisible = ref(false)
const current = ref<Source | null>(null)

const currentNo = computed<number | null>(() => {
  if (!current.value) return null
  const row = rows.value.find((x) => x.id === current.value?.id)
  return row?._no ?? current.value.id
})

function onPrefixChange(): void {
  prefix.savePrefs()
  const p = prefix.current
  message(p ? `复制时拼接 ${p.name || p.prefix}` : '复制原始直链')
}

function onPrefixSelect(): void {
  prefix.setEnabled(true)
  onPrefixChange()
}

function platformText(p: string): string {
  return PLAT[p] || p
}

/** 版本号本身可能已带 v 前缀，避免显示成 vv1.2.0 */
function versionText(s: Source): string {
  const v = (s.version || '').trim()
  if (!v) return ''
  return /^v/i.test(v) ? v : `v${v}`
}

function mirrorCount(s: Source): number {
  return (s.mirrors || []).length
}

function variantCount(s: Source): number {
  return (s.variants || []).length
}

function variantTitles(s: Source): string {
  return (s.variants || [])
    .map(
      (v) =>
        `${v.origin_repo || v.url || ''}${v.version ? ' · v' + v.version : ''}${v.is_alive ? '' : ' · 失效'}`,
    )
    .join('\n')
}

function rel(s: Source): { t: string; full: string } {
  return fmtRel(s.repo_pushed_at || s.content_updated_at || s.last_alive || s.last_checked || '')
}

function tipBits(s: Source): string {
  const bits: string[] = []
  if (s.repo_pushed_at) bits.push(`GitHub 仓库更新 ${fmtFull(s.repo_pushed_at)}`)
  if (s.content_updated_at) bits.push(`脚本内容更新 ${fmtFull(s.content_updated_at)}`)
  if (s.last_checked) bits.push(`最近检测 ${fmtFull(s.last_checked)}`)
  return bits.join('\n')
}

function download(id: number): void {
  const a = document.createElement('a')
  a.href = downloadUrl(id)
  document.body.appendChild(a)
  a.click()
  a.remove()
}

function onExportZip(): void {
  const list = rows.value
  if (!list.length) {
    message('当前筛选没有可导出的记录', { type: 'warning' })
    return
  }
  const a = document.createElement('a')
  a.href = exportZipUrl(list.map((s) => s.id))
  document.body.appendChild(a)
  a.click()
  a.remove()
  message(`正在打包 ${list.length} 条…`)
}

async function onOpen(id: number): Promise<void> {
  const s = await openDetail(id)
  if (!s) return
  current.value = s
  dlgVisible.value = true
}

/** 按 / 聚焦搜索框（输入控件内不拦截） */
function onGlobalKeydown(e: KeyboardEvent): void {
  if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
  const target = e.target as HTMLElement | null
  const tag = target?.tagName?.toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return
  e.preventDefault()
  searchInput.value?.focus()
}

onMounted(() => {
  void load().catch(() => undefined)
  void loadStats()
  document.addEventListener('keydown', onGlobalKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onGlobalKeydown)
})
</script>

<template>
  <div class="home-page">
    <header class="home-topbar">
      <div class="home-topbar-inner">
        <router-link to="/" class="home-brand">
          <img :src="logoUrl" alt="" class="home-brand-logo" />
          <span>{{ title }}</span>
        </router-link>

        <div class="home-nav-actions">
          <button
            type="button"
            class="home-icon-btn"
            :aria-label="appStore.isDark ? '切换到亮色模式' : '切换到暗色模式'"
            @click="appStore.toggleDark()"
          >
            <ElIcon :size="17">
              <Sunny v-if="appStore.isDark" />
              <Moon v-else />
            </ElIcon>
          </button>
          <router-link class="home-icon-btn" to="/admin" aria-label="后台管理" title="后台管理">
            <ElIcon :size="17"><UserFilled /></ElIcon>
          </router-link>
        </div>
      </div>
    </header>

    <main class="home-main">
      <section class="home-hero">
        <h1>自定义音源聚合</h1>
        <p>聚合公开渠道发布的洛雪自定义音源链接，方便复制导入。</p>

        <label class="home-search">
          <ElIcon class="home-search-icon" :size="17"><Search /></ElIcon>
          <input
            ref="searchInput"
            v-model="q"
            type="search"
            placeholder="搜索名称 / 作者 / 链接…"
            @keydown.esc="q = ''"
          />
          <kbd>/</kbd>
        </label>

        <div class="home-stats">
          <span
            >已收录 <b>{{ stats.total }}</b></span
          >
          <i></i>
          <span
            >当前可访问 <b>{{ stats.alive }}</b></span
          >
          <i></i>
          <span
            >疑似音源 <b>{{ stats.valid }}</b></span
          >
          <i></i>
          <span
            >实测可用 <b>{{ stats.usable }}</b></span
          >
          <i></i>
          <span :title="stats.lastCrawlFull"
            >最近爬取 <b>{{ stats.lastCrawl }}</b></span
          >
        </div>
      </section>

      <div class="home-toolbar">
        <div class="home-tabs" role="tablist" aria-label="按状态筛选">
          <button
            v-for="tab in statusTabs"
            :key="tab.key"
            type="button"
            class="home-tab"
            :class="{ active: statusFilter === tab.key }"
            role="tab"
            :aria-selected="statusFilter === tab.key"
            @click="statusFilter = tab.key"
          >
            {{ tab.label }} {{ statusCounts[tab.key] }}
          </button>
        </div>

        <div class="home-tools">
          <select v-model="typeFilter" class="home-select" aria-label="脚本类型">
            <option value="src">音源与存疑</option>
            <option value="source">仅音源</option>
            <option value="unk">仅存疑</option>
            <option value="all">全部记录</option>
          </select>

          <template v-if="prefix.hasPrefixes">
            <ElCheckbox v-model="prefix.enabled" size="small" @change="onPrefixChange">
              加速前缀
            </ElCheckbox>
            <ElSelect
              v-if="prefix.prefixes.length > 1"
              v-model="prefix.index"
              size="small"
              style="width: 120px"
              @change="onPrefixSelect"
            >
              <ElOption
                v-for="(p, i) in prefix.prefixes"
                :key="i"
                :label="p.name || p.prefix"
                :value="i"
              />
            </ElSelect>
          </template>

          <button type="button" class="home-btn" @click="onExportZip">
            <ElIcon :size="13"><Download /></ElIcon>
            导出 ZIP
          </button>
        </div>
      </div>

      <div v-if="loading && !rows.length" class="home-state">正在加载音源列表…</div>
      <div v-else-if="!rows.length" class="home-state">
        没有匹配的音源，试试调整搜索或筛选条件。
      </div>
      <ol v-else class="home-list">
        <li v-for="s in rows" :key="s.id" class="home-row" @click="onOpen(s.id)">
          <span class="home-idx">{{ s._no }}</span>

          <div class="home-row-main">
            <div class="home-row-title">
              <span class="home-name">{{ s.name || baseName(s.url) }}</span>
              <span class="home-pill" :class="STATUS_PILL[statusKey(s)]">
                <i class="home-dot"></i>{{ STATUS_TXT[statusKey(s)] }}
              </span>
              <span class="home-pill" :class="PROBE_PILL[probeKey(s)]" :title="probeTip(s)">
                <i v-if="probeKey(s) !== 'none'" class="home-dot"></i>
                {{ PROBE_TXT[probeKey(s)] }}
              </span>
              <span
                v-if="s.probe_status === 'usable' && s.confidence"
                class="home-pill outline"
                :title="confidenceTip(s)"
              >
                置信度 {{ s.confidence }}
              </span>
              <span v-if="!s.looks_valid" class="home-pill warning">非音源?</span>
              <span v-else-if="s.valid_tier !== 'confirmed'" class="home-pill outline">待验证</span>
              <span
                v-if="mirrorCount(s)"
                class="home-pill outline"
                :title="(s.mirrors || []).join('\n')"
              >
                +{{ mirrorCount(s) }} 镜像
              </span>
              <span v-if="variantCount(s)" class="home-pill outline" :title="variantTitles(s)">
                +{{ variantCount(s) }} 变体
              </span>
              <span v-for="p in s.platforms || []" :key="p" class="home-tag">
                {{ platformText(p) }}
              </span>
            </div>

            <div class="home-meta">
              <span v-if="s.version">版本 {{ versionText(s) }}</span>
              <span v-if="s.author">{{ s.author }}</span>
              <span :title="tipBits(s)">更新于 {{ rel(s).t }}</span>
            </div>
          </div>

          <div class="home-row-actions">
            <button
              type="button"
              class="home-btn primary"
              @click.stop="copyText(withPrefix(s.url))"
            >
              复制
            </button>
            <button
              type="button"
              class="home-btn icon"
              aria-label="下载脚本"
              @click.stop="download(s.id)"
            >
              <ElIcon :size="14"><Download /></ElIcon>
            </button>
          </div>
        </li>
      </ol>
    </main>

    <footer class="home-footer">
      本工具仅索引公开链接与脚本元数据，不存储、不解析任何音乐内容；脚本的合规与使用风险由使用者自行承担。
    </footer>

    <SourceDetail v-model="dlgVisible" :source="current" :no="currentNo" />
  </div>
</template>
