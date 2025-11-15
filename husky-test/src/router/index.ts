import { routes } from 'vue-router/auto-routes'
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
// import useUserStore from '@/store/useUserStore'
// import { getToken, setToken } from '@/utils'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

router.beforeEach(async (to, from, next) => {
  // if (to.meta) {
  //   const { path, fullPath, name, query } = from
  //   // eslint-disable-next-line no-param-reassign
  //   to.meta.from = { path, fullPath, name, query }
  // }
  // if (to.query.token) {
  //   setToken(to.query.token as string)
  //   delete to.query.token
  //   next({ ...to, query: to.query, replace: true })
  //   return
  // }
  // if (to.path !== '/login') {
  //   const userStore = useUserStore()
  //   const token = getToken()
  //   if (token) {
  //     if (!userStore.userInfo) {
  //       await userStore.getUserInfo()
  //     }
  //     if (!userStore.routes) {
  //       await userStore.getRoutes()
  //       if (to.path === '/404' && to.redirectedFrom) {
  //         next(to.redirectedFrom)
  //         return
  //       }
  //     }
  //   } else {
  //     next({
  //       path: '/login',
  //       query: { redirect: encodeURIComponent(window.location.href) },
  //     })
  //     return
  //   }
  // }
  next()
})

export default router
