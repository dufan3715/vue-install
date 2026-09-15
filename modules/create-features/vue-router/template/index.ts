/**
 * @file Vue Router 路由配置
 * @description
 * 统一管理系统前端路由、页面导航守卫、权限拦截及 URL Token 解析注入。
 * 在开启 unplugin-vue-router 时，底层 routes 将被自动文件路由系统接管。
 *
 * @example
 * ```ts
 * import router from '@/router'
 * router.push('/home')
 * ```
 */

import type { RouteRecordRaw } from 'vue-router'
import { createRouter, createWebHistory } from 'vue-router'

import { getToken, setToken } from '@/utils/authToken'

const routes: Array<RouteRecordRaw> = [
  {
    path: '/',
    redirect: '/home',
    component: () => import('@/layout/index.vue'),
    children: [
      {
        path: '/home',
        component: () => import('@/views/home/index.vue'),
      },
      {
        path: '/about',
        component: () => import('@/views/about/index.vue'),
      },
    ],
  },
  {
    path: '/login',
    component: () => import('@/views/login/index.vue'),
  },
  {
    path: '/error',
    children: [
      {
        path: '403',
        component: () => import('@/views/error/403/index.vue'),
      },
      {
        path: '404',
        component: () => import('@/views/error/404/index.vue'),
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(async (to) => {
  /* 清除地址栏 token 参数并持久化（不直接变异 to，通过返回新定位 replace） */
  if (typeof to.query.token === 'string') {
    setToken(to.query.token)
    return { ...to, query: { ...to.query, token: undefined }, replace: true }
  }

  const token = getToken()
  if (to.meta?.authRequired && !token) {
    return {
      path: '/login',
      // 保存原始地址即可：router 序列化 query 时会自动编码，
      // 登录页读取 route.query.redirect 得到的已是解码后的地址，直接跳转即可
      query: { redirect: window.location.href },
    }
  }

  // if (!token) {
  //   useUserStore().removeUserInfo()
  // }
  return true
})

export default router
