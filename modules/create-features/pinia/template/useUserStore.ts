import { defineStore } from 'pinia'
import { ref } from 'vue'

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

