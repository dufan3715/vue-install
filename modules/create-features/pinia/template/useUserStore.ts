import { defineStore } from 'pinia'
import { customRef } from 'vue'

import { fetchUserInfo, httpLogout } from '@/api/user'
import router from '@/router'
import { getToken, removeToken } from '@/utils/authToken'

type UserInfo = {
  [x: string]: any
}

export const useUserStore = defineStore('user', () => {
  let _value: UserInfo | undefined
  let _fetchPromise: Promise<any> | null = null

  const userInfo = customRef<UserInfo | undefined>((track, trigger) => ({
    get() {
      track()
      if (!_value && getToken()) {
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
          const res = await fetchUserInfo()
          userInfo.value = res.data
        } catch {
          // 401/网络错误由 request 拦截器统一处理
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
      await httpLogout()
    } finally {
      removeToken()
      removeUserInfo()
      if (to === '/login' && window.location.pathname !== '/login') {
        const redirect = encodeURIComponent(window.location.href)
        const mobile = _value?.mobile
        router.replace({ path: '/login', query: isRedirect ? { redirect, mobile } : undefined })
      } else {
        router.replace({ path: to })
      }
    }
  }

  return { getUserInfo, logout, userInfo, removeUserInfo }
})
