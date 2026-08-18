# Axios 请求封装

基于 Axios 的 HTTP 请求封装，提供统一的请求拦截、响应处理和错误处理机制。

## 功能特性

- 🔄 **全局 Loading 状态管理** — 响应式的 `requestLoading`，自带 300ms 防抖，避免闪烁
- 🚦 **请求并发控制** — 可配置 `maxConcurrent`，超出时自动排队调度（排队被取消时安全 Reject，避免 Promise 永久挂起）
- ❌ **请求取消** — 支持按 `requestId` 单个取消 / 无参取消全部
- 🏎️ **竞态请求自动取消** — `abortPrevious` 自动取消同 URL+Method 的上一个 pending 请求
- ⚙️ **请求配置拦截** — `configRewrite` 可在请求发出前统一注入 Token 等逻辑
- 🛡️ **错误统一处理** — `onError` 回调，解耦请求与 UI 错误提示

## 核心 API

### `createRequest(options?)`

工厂函数，创建一个完整的请求实例。

```typescript
import { createRequest } from '@/utils/request'

const { request, requestLoading, cancelRequest } = createRequest({
  axiosConfig: {
    baseURL: '/api',
    timeout: 30000,
  },
  maxConcurrent: 6,
  configRewrite: (config) => {
    // 统一注入 Token
    const token = getToken()
    if (token && config.headers && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  onError: (error) => {
    const { response, status } = error
    const message = response?.data?.message || error.message
    if (status === 401 || response?.data?.code === 401) {
      cancelRequest() // 取消所有请求
      router.replace({ path: '/login' })
    }
    notification.error({ message: 'Error', description: message })
  },
})
```

#### `CreateRequestOptions` 参数说明

| 参数            | 类型                  | 默认值 | 说明                                                                    |
| --------------- | --------------------- | ------ | ----------------------------------------------------------------------- |
| `axiosConfig`   | `CreateAxiosDefaults` | —      | Axios 实例创建配置（`baseURL`、`timeout` 等）                           |
| `maxConcurrent` | `number`              | `6`    | 最大并发请求数，超出后自动排队等待                                      |
| `configRewrite` | `(config) => config`  | —      | 请求拦截器中的配置改写函数，用于注入 Token 等                           |
| `onError`       | `(error) => void`     | —      | 统一错误处理回调，接收包含 `response`、`status`、`message` 等字段的对象 |

#### 返回值

| 属性             | 类型                   | 说明                                                      |
| ---------------- | ---------------------- | --------------------------------------------------------- |
| `request`        | `AxiosInstance`        | Axios 实例，支持 `get` / `post` / `put` / `delete` 等方法 |
| `requestLoading` | `Ref<boolean>`         | 响应式的全局 Loading 状态                                 |
| `cancelRequest`  | `(requestId?) => void` | 取消请求函数，传 `requestId` 取消单个，不传取消全部       |

### 默认导出

模板默认创建了一个开箱即用的实例：

```typescript
// request/index.ts 底部
export const { cancelRequest, request, requestLoading } = createRequest({
  axiosConfig: {
    baseURL: import.meta.env.VITE_SERVICE_BASE_URL || '/api',
    timeout: 30000,
  },
})

export default request
```

## 使用方法

### 基础请求

```typescript
import { request } from '@/utils'

// GET 请求
const data = await request.get('/api/users')

// POST 请求
const result = await request.post('/api/users', { name: 'John' })
```

### 扩展配置项

通过 `declare module 'axios'` 扩展了 `AxiosRequestConfig`，以下为全部扩展字段：

| 配置项          | 类型         | 说明                                                     |
| --------------- | ------------ | -------------------------------------------------------- |
| `ignoreError`   | `boolean`    | 忽略错误提示（不触发 `onError` 回调）                    |
| `ignoreLoading` | `boolean`    | 该请求不计入全局 Loading 状态                            |
| `raw`           | `boolean`    | 返回完整的 `AxiosResponse` 而非 `response.data`          |
| `requestId`     | `symbol`     | 自定义请求 ID，用于精确取消指定请求                      |
| `abortPrevious` | `boolean`    | 自动取消同 URL+Method 的上一个 pending 请求              |
| `cancel`        | `() => void` | 内部注入的取消函数（由框架自动管理，一般不需要手动设置） |

### 请求配置示例

```typescript
import { request, cancelRequest } from '@/utils'

// 忽略错误提示
request.get('/api/data', { ignoreError: true })

// 忽略 Loading
request.get('/api/data', { ignoreLoading: true })

// 返回原始响应（完整 AxiosResponse）
request.get('/api/data', { raw: true })

// 取消单个请求
const requestId = Symbol('myRequest')
request.get('/api/data', { requestId })
cancelRequest(requestId)

// 取消所有请求
cancelRequest()

// 自动取消上一个同接口的 pending 请求（解决列表页快速切换条件导致的竞态问题）
request.get('/api/list', { params: { page: 1 }, abortPrevious: true })
```

### 全局 Loading 状态

`requestLoading` 是一个响应式的 `Ref<boolean>`，内置 300ms 防抖避免闪烁：

```vue
<script setup>
import { requestLoading } from '@/utils'
</script>

<template>
  <div v-if="requestLoading">加载中...</div>
</template>
```

## 响应处理

### 业务状态码

响应拦截器会检查服务端返回的 `data.code`：

- `code === 0` 或 `code === 200`（或未声明 `code`）：视为请求成功，返回 `response.data`（或配置 `raw: true` 时返回完整 `response`）
- `code !== 0 && code !== 200`：视为业务错误，抛出 `Error(data.message)` 并触发 `onError`（除非 `ignoreError: true`）

### HTTP 错误

网络错误 / 超时 / 非 2xx 状态码等会进入 error 拦截器：

- 如果请求是被 `AbortController` 主动取消的（`signal.aborted === true`），不触发 `onError`
- 其他情况触发 `onError` 回调（除非 `ignoreError: true`）

## 接口类型定义（推荐）

建议在项目中创建 `API.d.ts` 全局类型文件，统一定义接口响应格式：

```typescript
// src/types/API.d.ts
declare namespace API {
  export interface Body<T = any> {
    code: number
    data: T
    message: string
  }
  export type Res<T = any> = Promise<Body<T>>
}
```

### 封装请求函数

```typescript
// src/api/user.ts
import { request } from '@/utils'

interface User {
  id: number
  name: string
  email: string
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

## 内部机制

### 并发控制与队列调度

- 维护 `activeRequests: Map<symbol, AxiosRequestConfig>` 记录进行中的网络请求
- 当活跃请求数达到 `maxConcurrent` 时，新请求进入 `requestQueue` 排队并保存 `(resolve, reject)`
- 活跃请求完成时自动唤醒排队队列的下一个请求
- 当排队中的请求被 `cancelRequest` 取消时，显式 Reject `AbortError`，保证调用方 Promise 正常结束而非挂起

### Loading 防抖

- 有活跃请求（且非 `ignoreLoading`）时立即设置 `requestLoading = true`
- 所有请求完成后延迟 300ms 才设置 `requestLoading = false`
- 避免连续请求之间的 Loading 闪烁

### 竞态取消 (`abortPrevious`)

- 当设置 `abortPrevious: true` 时，在请求拦截器中自动查找并取消同 URL + Method 的 pending 请求
- 典型场景：列表页快速切换筛选条件，因参数不同导致接口耗时差异，响应返回无序
