<script setup lang="ts">
import { ArrowLeft, HomeFilled } from '@element-plus/icons-vue'
import { ElButton } from 'element-plus'
import { useRouter } from 'vue-router'

defineProps<{
  code: string
  title: string
  description?: string
}>()

const router = useRouter()
</script>

<template>
  <div class="error-page">
    <p class="error-page__code">{{ code }}</p>
    <h2 class="error-page__title">{{ title }}</h2>
    <p v-if="description" class="error-page__description">{{ description }}</p>
    <div class="error-page__actions">
      <ElButton :icon="ArrowLeft" @click="router.back()">返回上一页</ElButton>
      <ElButton type="primary" :icon="HomeFilled" @click="router.replace('/')"> 回到首页 </ElButton>
    </div>
  </div>
</template>

<style scoped>
.error-page {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100%;
  color: var(--el-text-color-regular);
  text-align: center;
}
.error-page__code {
  margin: 0;
  color: var(--el-color-primary);
  font-size: 96px;
  font-weight: 700;
  line-height: 1;
}
.error-page__title {
  margin: 16px 0 8px;
  color: var(--el-text-color-primary);
  font-size: 20px;
}
.error-page__description {
  margin: 0 0 24px;
}
</style>
