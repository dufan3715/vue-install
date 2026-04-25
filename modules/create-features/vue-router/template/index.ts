import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
// import useUserStore from '@/store/useUserStore'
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
  /* 清除地址栏token参数 */
  if (typeof to.query.token === 'string') {
    setToken(to.query.token)
    delete to.query.token
    return { ...to, query: to.query, replace: true }
  }

  const token = getToken()
  if (to.meta.authRequired && !token) {
    return {
      path: '/login',
      query: { redirect: encodeURIComponent(window.location.href) },
    }
  }

  // const userStore = useUserStore()
  // if (token && !userStore.userInfo) {
  //   await userStore.getUserInfo().finally(() => {
  //     return true
  //   })
  //   return false
  // } else {
  //   userStore.removeUserInfo()
  // }
  return true
})

export default router
