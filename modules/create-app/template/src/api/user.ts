/**
 * @file 用户相关接口 API
 * @description 全局通用接口示例：封装用户登录、登出及获取个人信息等 HTTP 请求。
 * 业务页面专属接口请放在 `views/<camelCase>/api/index.ts`，不要继续堆到 src/api。
 */

import request from '@/utils/request'

/**
 * 登录入参
 * @description 登录表单字段，按后端协议扩展
 */
export interface LoginParams {
  username?: string
  password?: string
  [key: string]: unknown
}

/**
 * 登录返回
 * @description 登录成功后返回的凭证数据
 */
export interface LoginResult {
  token?: string
  [key: string]: unknown
}

/**
 * 当前用户信息
 * @description 用户中心展示与权限判断所需字段
 */
export interface UserInfo {
  id?: string | number
  name?: string
  avatar?: string
  mobile?: string
  roles?: string[]
  permissions?: string[]
  [key: string]: unknown
}

/**
 * 用户登录接口
 * @description 提交登录表单，返回后续请求所需的凭证
 */
export const httpLogin = (data?: LoginParams): API.Res<LoginResult> => {
  return request.post('/user/login', data)
}

/**
 * 用户登出接口
 * @description 通知后端注销当前会话，前端凭据由调用方清理
 */
export const httpLogout = (): API.Res => {
  return request.post('/user/logout')
}

/**
 * 获取当前登录用户信息
 * @description 拉取当前用户资料，供 Store 与页面展示使用
 */
export const fetchUserInfo = (): API.Res<UserInfo> => {
  return request.get('/user/info')
}
