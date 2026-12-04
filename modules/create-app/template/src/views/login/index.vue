<script lang="ts" setup>
import { useRoute, useRouter } from 'vue-router'

/**
 * 登录页不需要 Layout
 */
definePage({ meta: { layout: false } })

const route = useRoute()
const router = useRouter()

/**
 * 将 redirect 归一化为站内相对路径：
 * - 兼容旧版/外部传入的绝对地址（同源时取 pathname + search + hash）
 * - 只允许站内地址，避免开放重定向
 */
const normalizeRedirect = (target: string) => {
  try {
    const url = new URL(target, window.location.origin)
    if (url.origin === window.location.origin) {
      return `${url.pathname}${url.search}${url.hash}`
    }
  } catch {
    // 非法 URL 交给下方兜底
  }
  return target.startsWith('/') ? target : '/'
}

/**
 * 模拟登录并回跳原地址
 */
const handleLogin = () => {
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
  router.replace(normalizeRedirect(redirect))
}
</script>

<template>
  <div class="login-page">
    <h1>登录</h1>
    <p>{{ $route.path }}</p>
    <button type="button" @click="handleLogin">模拟登录</button>
  </div>
</template>

<style scoped lang="css">
.login-page {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
}
</style>
