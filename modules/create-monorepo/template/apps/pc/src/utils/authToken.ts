const TokenKey = '__token__'

export function getToken() {
  return localStorage.getItem(TokenKey)
}

export function removeToken() {
  localStorage.removeItem(TokenKey)
}

export function setToken(token: string) {
  localStorage.setItem(TokenKey, token)
}

