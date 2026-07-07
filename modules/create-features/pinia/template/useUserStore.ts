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
  let _fetching = false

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
    _value = undefined
  }

  const getUserInfo = async (options?: { force?: boolean }) => {
    if (_fetching) return
    if (options?.force) removeUserInfo()
    if (_value) return _value
    _fetching = true

    try {
      const res = await fetchUserInfo()
      userInfo.value = res.data
    } catch {
      // 401/网络错误由 request 拦截器统一处理
    } finally {
      _fetching = false
    }
    return _value
  }

  const logout = async () => {
    try {
      await httpLogout()
    } finally {
      const redirect = encodeURIComponent(window.location.href)
      const mobile = _value?.mobile
      removeToken()
      removeUserInfo()
      if (window.location.pathname !== '/login') {
        router.replace({ path: '/login', query: { redirect, mobile } })
      }
    }
  }

  return { getUserInfo, logout, userInfo, removeUserInfo }
})
