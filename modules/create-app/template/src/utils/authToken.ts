/**
 * @file 用户凭据 (Token) 本地存储工具
 * @description
 * 统一管理客户端用户登录凭据（Token）的存储、读取与清除操作。
 */

const TokenKey = '__token__'

/**
 * 获取本地存储的 Token
 */
export function getToken() {
  return localStorage.getItem(TokenKey)
}

/**
 * 移除本地存储的 Token
 */
export function removeToken(): void {
  localStorage.removeItem(TokenKey)
}

/**
 * 设置本地存储的 Token
 * @param token - Token 字符串
 */
export function setToken(token: string): void {
  localStorage.setItem(TokenKey, token)
}
