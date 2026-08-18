/**
 * @file 用户状态管理 Store (Pinia)
 * @description
 * 管理当前登录用户的基本信息、权限状态、登录/登出及 Token 生命周期。
 * 配合 customRef 与 Promise 缓存机制，自动请求用户信息，并且防止多次并发请求。
 *
 * @example
 * ```ts
 * import { useUserStore } from '@/stores/useUserStore'
 * const userStore = useUserStore()
 *
 * // 获取用户响应式状态
 * console.log(userStore.userInfo)
 *
 * // 退出登录
 * await userStore.logout('/login')
 * ```
 */

import { defineStore } from 'pinia'
import { customRef } from 'vue'

import { fetchUserInfo, httpLogout } from '@/api/user'
import router from '@/router'
import { getToken, removeToken } from '@/utils/authToken'

export type UserInfo = {
  id?: string | number
  name?: string
  avatar?: string
  roles?: string[]
  permissions?: string[]
  mobile?: string
  [x: string]: any
}

export const useUserStore = defineStore('user', () => {
  let _value: UserInfo | undefined
  let _fetchPromise: Promise<any> | null = null

  // 使用 customRef 封装，当未获取到用户信息且存在 Token 时自动触发获取
  const userInfo = customRef<UserInfo | undefined>((track, trigger) => ({
    get() {
      track()
      if (!_value && typeof getToken === 'function' && getToken()) {
        getUserInfo()
      }
      return _value
    },
    set(val) {
      _value = val
      trigger()
    },
  }))

  const removeUserInfo = () => {
    userInfo.value = undefined
  }

  const getUserInfo = async (options?: { force?: boolean }) => {
    if (options?.force) {
      _value = undefined
      _fetchPromise = null
    }
    if (_value) return _value

    if (!_fetchPromise) {
      _fetchPromise = (async () => {
        try {
          if (typeof fetchUserInfo === 'function') {
            const res = await fetchUserInfo()
            userInfo.value = res.data
          }
        } catch {
          // 401/网络错误通常由 Axios 拦截器统一处理
        } finally {
          _fetchPromise = null
        }
      })()
    }

    await _fetchPromise
    return _value
  }

  const logout = async (to = '/login', isRedirect = false) => {
    try {
      if (typeof httpLogout === 'function') {
        await httpLogout()
      }
    } finally {
      if (typeof removeToken === 'function') {
        removeToken()
      }
      removeUserInfo()
      if (router && typeof router.replace === 'function') {
        if (to === '/login' && window.location.pathname !== '/login') {
          const redirect = encodeURIComponent(window.location.href)
          const mobile = _value?.mobile
          router.replace({ path: '/login', query: isRedirect ? { redirect, mobile } : undefined })
        } else {
          router.replace({ path: to })
        }
      }
    }
  }

  return { getUserInfo, logout, userInfo, removeUserInfo }
})

export default useUserStore
