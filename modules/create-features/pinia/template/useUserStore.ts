/**
 * @file 用户状态管理 Store (Pinia)
 * @description
 * 管理当前登录用户的基本信息、权限状态、登录/登出及 Token 生命周期。
 * 配合 customRef 与 Promise 缓存机制：读取时按需自动请求用户信息，并发调用共享同一请求。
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
import { customRef, reactive } from 'vue'

import { fetchUserInfo, httpLogout } from '@/api/user'
import router from '@/router'
import { getToken, removeToken } from '@/utils/authToken'

/**
 * 用户信息
 * @description 用户中心展示与权限判断所需字段
 */
export type UserInfo = {
  id?: string | number
  name?: string
  avatar?: string
  roles?: string[]
  permissions?: string[]
  mobile?: string
  [x: string]: any
}

/**
 * 用户状态 Store
 * @description 管理登录用户信息、Token 生命周期及登出流程
 */
export const useUserStore = defineStore('user', () => {
  let _value: UserInfo | undefined
  let _fetchPromise: Promise<any> | null = null
  // 用户信息请求序号，force 刷新时递增以丢弃在途旧响应
  let _fetchSeq = 0

  // 使用 customRef 封装，当未获取到用户信息且存在 Token 时自动触发获取
  const userInfo = customRef<UserInfo | undefined>((track, trigger) => ({
    get() {
      track()
      if (!_value && getToken()) {
        getUserInfo()
      }
      return _value
    },
    set(val) {
      _value = val ? reactive(val) : undefined
      trigger()
    },
  }))

  const removeUserInfo = () => {
    userInfo.value = undefined
  }

  const getUserInfo = async (options?: { force?: boolean }) => {
    if (options?.force) {
      // 递增序号后，在途旧请求返回时序号不匹配，其结果不写入
      _fetchSeq += 1
      _fetchPromise = null
    } else if (_value) {
      return _value
    }

    if (!_fetchPromise) {
      const seq = _fetchSeq
      _fetchPromise = (async () => {
        try {
          const res = await fetchUserInfo()
          // 仅当期间未发生新的 force 刷新时才写入
          if (seq === _fetchSeq) {
            userInfo.value = res.data
          }
        } catch {
          // 401/网络错误由 request 拦截器统一处理
        } finally {
          if (seq === _fetchSeq) {
            _fetchPromise = null
          }
        }
      })()
    }

    await _fetchPromise
    return _value
  }

  const logout = async (to = '/login', isRedirect = false) => {
    // 在清空 userInfo 前快照 mobile，供登录页回显手机号
    const mobile = _value?.mobile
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
          // redirect 保存站内相对地址，登录页直接读取跳转
          const redirect = window.location.pathname + window.location.search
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
