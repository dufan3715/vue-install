export const httpLogin = (): API.Res => {
  return request.get('/user/login')
}

export const httpLogout = (): API.Res => {
  return request.get('/user/logout')
}

export const fetchUserInfo = (): API.Res => {
  return request.get('/user/info')
}
