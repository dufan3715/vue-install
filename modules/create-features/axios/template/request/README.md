# Axios 请求封装

基于 Axios 的 HTTP 请求封装，提供统一的请求拦截、响应处理和错误处理机制。

## 功能特性

- 全局 Loading 状态管理
- 请求并发控制
- 请求取消功能
- 错误统一处理

## 使用方法

### 基础使用

```typescript
import { request } from '@/utils'

// GET 请求
const data = await request.get('/api/users')

// POST 请求
const result = await request.post('/api/users', { name: 'John' })
```

### 请求配置

```typescript
// 忽略错误提示
request.get('/api/data', { ignoreError: true })

// 忽略 Loading
request.get('/api/data', { ignoreLoading: true })

// 返回原始响应
request.get('/api/data', { raw: true })

// 取消请求
import { cancelRequest } from '@/utils'
const requestId = Symbol()
request.get('/api/data', { requestId })
cancelRequest(requestId)
```

### 全局 Loading 状态

```vue
<script setup>
import { requestLoading } from '@/utils'
</script>

<template>
  <div v-if="requestLoading">加载中...</div>
</template>
```

## API.d.ts 类型定义

在封装请求函数时，使用 `API.d.ts` 定义接口响应类型，提供完整的类型支持。

### 定义接口类型

在 `API.d.ts` 中定义接口响应类型：

```typescript
declare namespace API {
  export interface DataType<T = any> {
    code: number
    data: T
    message: string
  }
  export type Res<T = any> = Promise<DataType<T>>
}
```

### 使用示例

```typescript
import { request } from '@/utils'
import type { API } from '@/utils/request/API'

// 定义用户类型
interface User {
  id: number
  name: string
  email: string
}

// 使用 API.Res 类型
const getUser = (): API.Res<User> => {
  return request.get('/api/user')
}

// 使用时自动推断类型
const user = await getUser()
// user.data 类型为 User
// user.code 类型为 number
// user.message 类型为 string
```

### 封装请求函数

```typescript
// api/user.ts
import { request } from '@/utils'
import type { API } from '@/utils/request/API'

interface User {
  id: number
  name: string
}

interface UserListParams {
  page: number
  pageSize: number
}

// 获取用户列表
export const getUserList = (params: UserListParams): API.Res<User[]> => {
  return request.get('/api/users', { params })
}

// 获取用户详情
export const getUserDetail = (id: number): API.Res<User> => {
  return request.get(`/api/users/${id}`)
}

// 创建用户
export const createUser = (data: Omit<User, 'id'>): API.Res<User> => {
  return request.post('/api/users', data)
}
```
