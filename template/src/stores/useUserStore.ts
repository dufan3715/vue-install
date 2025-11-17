import { ref } from 'vue'
import { defineStore } from 'pinia'

type UserInfo = {
  [x: string]: any
}

export const useUserStore = defineStore('user', () => {
  const userInfo = ref<UserInfo>()

  const getUserInfo = async () => {
    // userInfo.value = await getUserInfoApi()
  }

  return { userInfo, getUserInfo }
})
