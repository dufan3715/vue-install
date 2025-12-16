# Vue Router 路由管理

基于 Vue Router 的页面路由管理模块，支持可选的文件系统路由增强。

## 功能特性

- 声明式路由配置
- 嵌套路由支持
- 导航守卫
- 路由懒加载
- 可选：unplugin-vue-router 文件系统路由
- 自动导入配置（无需手动 import）

## 安装

```bash
pnpm create @nicecode/frontend features vue-router
```

## 使用方法

### 路由配置

在 `router/index.ts` 中配置路由：

```ts
import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

export const routes: Array<RouteRecordRaw> = [
  {
    path: '/',
    component: () => import('@/layout/index.vue'),
    children: [
      {
        path: '/home',
        name: 'home',
        component: () => import('@/views/home/index.vue'),
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

export default router
```

### 页面跳转

```vue
<script setup lang="ts">
import { useRouter, useRoute } from 'vue-router'

const router = useRouter()
const route = useRoute()

// 编程式导航
function goToAbout() {
  router.push('/about')
  // 或带参数
  router.push({ name: 'about', query: { id: '123' } })
}

// 获取路由参数
const id = route.query.id
</script>

<template>
  <!-- 声明式导航 -->
  <RouterLink to="/about">关于</RouterLink>
  <button @click="goToAbout">跳转</button>
</template>
```

### 导航守卫

```ts
// 全局前置守卫
router.beforeEach(async (to, from, next) => {
  // 权限验证
  if (to.meta.requiresAuth && !isAuthenticated()) {
    next('/login')
    return
  }
  next()
})

// 路由独享守卫
const routes = [
  {
    path: '/admin',
    component: Admin,
    beforeEnter: (to, from, next) => {
      // ...
    },
  },
]
```

## 文件系统路由（unplugin-vue-router）

如果启用了 unplugin-vue-router，路由将基于 `views/` 目录结构自动生成。

### 目录结构

```
views/
├── index.vue          → /
├── about.vue          → /about
├── users/
│   ├── index.vue      → /users
│   └── [id].vue       → /users/:id
└── [...404].vue       → 404 页面
```

### 页面元信息

使用 `definePage` 宏定义页面元信息：

```vue
<script setup lang="ts">
definePage({
  name: 'UserDetail',
  meta: {
    title: '用户详情',
    requiresAuth: true,
  },
})
</script>
```

### 动态路由参数

```vue
<!-- views/users/[id].vue -->
<script setup lang="ts">
const route = useRoute('/users/[id]')
const userId = route.params.id
</script>
```

## 最佳实践

### 1. 路由懒加载

始终使用动态导入实现懒加载：

```ts
component: () => import('@/views/home/index.vue')
```

### 2. 路由元信息

利用 meta 字段存储页面配置：

```ts
{
  path: '/admin',
  meta: {
    title: '管理后台',
    requiresAuth: true,
    roles: ['admin'],
  },
}
```

### 3. 滚动行为

配置页面切换时的滚动位置：

```ts
const router = createRouter({
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    return { top: 0 }
  },
})
```

## 配置说明

| 配置项                 | 说明                           |
| ---------------------- | ------------------------------ |
| `createWebHistory`     | HTML5 History 模式             |
| `createWebHashHistory` | Hash 模式                      |
| `scrollBehavior`       | 滚动行为控制                   |
| `routesFolder`         | unplugin-vue-router 路由目录   |

## 项目结构

安装后会在项目中创建以下结构：

```
src/
└── router/
    ├── index.ts        # 路由配置
    └── README.md       # 使用说明
```

如果启用 unplugin-vue-router，还会生成：

```
src/
├── router/
│   ├── index.ts              # 路由配置（自动导入 routes）
│   └── typed-router.d.ts     # 类型定义（自动生成）
└── views/                    # 文件系统路由目录
    ├── index.vue
    └── ...
```

