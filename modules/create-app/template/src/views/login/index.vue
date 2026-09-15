<script lang="ts" setup>
import { useRoute, useRouter } from 'vue-router'

/**
 * 登录页不需要 Layout
 */
definePage({ meta: { layout: false } })

const route = useRoute()
const router = useRouter()

/**
 * 模拟登录并回跳原地址
 * 守卫/401 处理保存 redirect 时存的是原始地址，
 * router 序列化已做编码，读取 route.query.redirect 得到的即为解码后的地址
 */
const handleLogin = () => {
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
  router.replace(redirect)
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
