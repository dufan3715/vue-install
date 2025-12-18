import { defineStore } from 'pinia'
import { ref } from 'vue'

import { fetchUserInfo, httpLogout } from '@/api/user'
import { removeToken } from '@/utils/authToken'
import router from '@/router'

export type UserInfo = {
  [x: string]: any
}

export const useUserStore = defineStore('user', () => {
  const userInfo = ref<UserInfo>()

  const getUserInfo = async () => {
    userInfo.value = await fetchUserInfo()
    return userInfo.value
  }

  const logout = async () => {
    try {
      await httpLogout()
    } finally {
      userInfo.value = undefined
      removeToken()
      router.push('/login')
    }
  }

  return { getUserInfo, logout, userInfo }
})
