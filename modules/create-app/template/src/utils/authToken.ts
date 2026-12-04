/**
 * @file 用户凭据 (Token) 本地存储工具
 * @description
 * 统一管理客户端用户登录凭据（Token）的存储、读取与清除操作。
 */

const TokenKey = '__token__'

/**
 * 获取本地存储的 Token
 * @description 从 localStorage 读取当前登录凭据，未登录时返回 null
 */
export function getToken() {
  return localStorage.getItem(TokenKey)
}

/**
 * 移除本地存储的 Token
 * @description 退出登录或凭据失效时清理本地会话
 */
export function removeToken(): void {
  localStorage.removeItem(TokenKey)
}

/**
 * 设置本地存储的 Token
 * @description 登录成功后持久化凭据，供后续请求与路由守卫读取
 * @param token - Token 字符串
 */
export function setToken(token: string): void {
  localStorage.setItem(TokenKey, token)
}
