/**
 * @file 用户相关接口 API
 * @description 封装用户登录、登出及获取个人信息等 HTTP 请求。
 */

import request from '@/utils/request'

/**
 * 用户登录接口
 */
export const httpLogin = (data?: any): API.Res => {
  return request.post('/user/login', data)
}

/**
 * 用户登出接口
 */
export const httpLogout = (): API.Res => {
  return request.post('/user/logout')
}

/**
 * 获取当前登录用户信息
 */
export const fetchUserInfo = (): API.Res => {
  return request.get('/user/info')
}
