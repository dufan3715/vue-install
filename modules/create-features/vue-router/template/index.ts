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
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

router.beforeEach(async (to, from, next) => {
  /* 向to.meta添加from属性 */
  if (to.meta) {
    const { fullPath, name, params, path, query } = from
    to.meta.from = { fullPath, name, params, path, query }
  }
  /* 清除地址栏token参数 */
  if (to.query.token) {
    setToken(to.query.token as string)
    delete to.query.token
    return next({ ...to, query: to.query, replace: true })
  }

  const token = getToken()
  if (to.meta.authRequired && !token) {
    return next({
      path: '/login',
      query: { redirect: encodeURIComponent(window.location.href) },
    })
  }

  // const userStore = useUserStore()
  // if (token) {
  //   await userStore.getUserInfo().finally(() => {
  //     next()
  //   })
  //   return
  // } else {
  //   userStore.removeUserInfo()
  // }
  next()
})

export default router
