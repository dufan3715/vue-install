import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { fetchUserInfo, httpLogout } from '@/api/user'
import router from '@/router'
import { removeToken } from '@/utils/authToken'

type UserInfo = {
  [x: string]: any
}

export const useUserStore = defineStore('user', () => {
  const _raw = ref<UserInfo>()

  const userInfo = computed({
    get: () => {
      if (!_raw.value) getUserInfo()
      return _raw.value
    },
    set: (val) => {
      _raw.value = val
    },
  })

  const removeUserInfo = () => {
    _raw.value = undefined
  }

  const getUserInfo = async (options?: { force?: boolean }) => {
    if (options?.force) _raw.value = undefined
    if (_raw.value) return _raw.value

    try {
      const res = await fetchUserInfo()
      _raw.value = res.data
    } catch {
      // 401/网络错误由 request 拦截器统一处理
    }
    return _raw.value
  }

  const logout = async () => {
    try {
      await httpLogout()
    } finally {
      const redirect = encodeURIComponent(window.location.href)
      const mobile = _raw.value?.mobile
      removeToken()
      removeUserInfo()
      if (window.location.pathname !== '/login') {
        router.replace({ path: '/login', query: { redirect, mobile } })
      }
    }
  }

  return { getUserInfo, logout, userInfo, removeUserInfo }
})
