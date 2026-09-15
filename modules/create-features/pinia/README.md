# Pinia 状态管理

基于 Pinia 的 Vue 状态管理模块，提供类型安全的全局状态管理能力。

## 功能特性

- Composition API 风格的 Store 定义
- 完整的 TypeScript 支持
- Vue DevTools 集成
- 提供 SSR 场景所需的 `typeof window` 防御式访问示例（模板默认面向 SPA，直用 localStorage）
- 轻量且高性能
- 自动导入配置（无需手动 import）

## 安装

```bash
pnpm create @nicecode/frontend features pinia
```

## 使用方法

### 定义 Store

推荐使用 Composition API 风格（Setup Store）：

```ts
// stores/useCounterStore.ts
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useCounterStore = defineStore('counter', () => {
  // state
  const count = ref(0)

  // getters
  const doubleCount = computed(() => count.value * 2)

  // actions
  function increment() {
    count.value++
  }

  return { count, doubleCount, increment }
})
```

### 在组件中使用

```vue
<script setup lang="ts">
import { useCounterStore } from '@/stores/useCounterStore'

const counterStore = useCounterStore()
</script>

<template>
  <div>
    <p>Count: {{ counterStore.count }}</p>
    <p>Double: {{ counterStore.doubleCount }}</p>
    <button @click="counterStore.increment">+1</button>
  </div>
</template>
```

### 解构响应式状态

使用 `storeToRefs` 保持响应性：

```ts
import { storeToRefs } from 'pinia'
import { useCounterStore } from '@/stores/useCounterStore'

const counterStore = useCounterStore()
// 解构 state 和 getters 需要 storeToRefs
const { count, doubleCount } = storeToRefs(counterStore)
// actions 可以直接解构
const { increment } = counterStore
```

## 最佳实践

### 1. 命名规范

- Store 文件：`use[Name]Store.ts`
- Store ID：使用 kebab-case，如 `'user-settings'`

### 2. 异步 Action

```ts
export const useUserStore = defineStore('user', () => {
  const userInfo = ref<UserInfo | null>(null)
  const loading = ref(false)

  async function fetchUserInfo() {
    loading.value = true
    try {
      userInfo.value = await getUserInfoApi()
    } finally {
      loading.value = false
    }
  }

  return { userInfo, loading, fetchUserInfo }
})
```

### 3. Store 组合

Store 之间可以相互调用：

```ts
import { useAuthStore } from './useAuthStore'

export const useUserStore = defineStore('user', () => {
  const authStore = useAuthStore()

  async function fetchUserInfo() {
    if (!authStore.isLoggedIn) return
    // ...
  }

  return { fetchUserInfo }
})
```

### 4. 持久化存储

安装 `pinia-plugin-persistedstate` 插件：

```ts
// main.ts
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'

const pinia = createPinia()
pinia.use(piniaPluginPersistedstate)
```

在 Store 中启用：

```ts
export const useUserStore = defineStore(
  'user',
  () => {
    // ...
  },
  {
    persist: true, // 或自定义配置
  },
)
```

## 配置说明

| 配置项    | 说明                         |
| --------- | ---------------------------- |
| Store ID  | 唯一标识，用于 DevTools 调试 |
| `persist` | 启用持久化（需安装插件）     |

## 项目结构

安装后会在项目中创建以下结构：

```
src/
└── stores/
    ├── README.md          # 使用说明
    └── useUserStore.ts    # 示例 Store
```
