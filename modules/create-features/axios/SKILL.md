---
name: axios
description: 本项目的 HTTP 请求封装（src/utils/request）速查：createRequest API、并发队列与取消机制、业务状态码约定、Blob 下载错误识别、configRewrite/onError 集成点。涉及发请求、下载文件、改 baseURL/timeout、处理 401 跳登录、loading 状态、取消请求、注入 Token 时查阅。
---

# Axios 请求封装（src/utils/request）

## API 速查

### `createRequest(options?)` — 请求实例工厂

| 参数            | 类型                  | 默认值 | 说明                                          |
| --------------- | --------------------- | ------ | --------------------------------------------- |
| `axiosConfig`   | `CreateAxiosDefaults` | —      | Axios 实例创建配置（`baseURL`、`timeout` 等） |
| `maxConcurrent` | `number`              | `6`    | 最大并发请求数，超出自动排队                  |
| `configRewrite` | `(config) => config`  | —      | 请求发出前的配置改写钩子（注入 Token 等）     |
| `onError`       | `(error) => void`     | —      | 统一错误回调，解耦 UI 错误提示                |

返回值：

| 属性             | 类型                   | 说明                                  |
| ---------------- | ---------------------- | ------------------------------------- |
| `request`        | `AxiosInstance`        | Axios 实例，默认导出                  |
| `requestLoading` | `Ref<boolean>`         | 全局 Loading 状态（300ms 防抖关闭）   |
| `cancelRequest`  | `(requestId?) => void` | 传 `requestId` 取消单个，不传取消全部 |

### 类型约定

- 响应结构：`src/utils/request/API.d.ts` 定义 `API.Body<T>`（`code` / `data` / `message?` / `msg?`）与 `API.Res<T>`
- 请求方法：API 函数声明 `API.Res<T>` 后，`request.get()` / `request.post()` 的返回类型会由 TypeScript 根据函数返回上下文推断，无需额外泛型或断言
- `config.raw = true` 时运行时返回 `AxiosResponse`，类型上仍需调用方显式断言
- 页面/全局 API 函数应声明 `API.Res<T>` 返回类型，直接 `return request.get('/x')` 即可，无需额外泛型或断言

### 请求级扩展配置（AxiosRequestConfig 增强）

| 属性            | 类型         | 说明                                                        |
| --------------- | ------------ | ----------------------------------------------------------- |
| `requestId`     | `symbol`     | 请求唯一 ID，用于精准取消                                   |
| `abortPrevious` | `boolean`    | 发起新请求时自动取消上一个相同 URL + Method 的 pending 请求 |
| `ignoreError`   | `boolean`    | 跳过 onError 统一提示，走自定义错误处理                     |
| `ignoreLoading` | `boolean`    | 不计入全局 loading 统计                                     |
| `raw`           | `boolean`    | 返回原始 AxiosResponse，默认仅返回 `response.data`          |
| `cancel`        | `() => void` | 手动取消请求的方法句柄                                      |

## 行为契约

- **接口分层**：页面/业务接口放 `views/<camelCase>/api/index.ts`；全局通用或跨页面接口放 `src/api/<module>.ts`；
- **业务成功判定**：响应拦截器默认 `code === 0 || code === 200` 视为成功，其余走 `onError`；
- **并发队列**：超出 `maxConcurrent` 的请求排队等待；排队阶段被 `cancelRequest` 取消时 reject `axios.CanceledError`，`axios.isCancel()` 可识别（与在途取消同一错误类型）；
- **abortPrevious**：仅匹配 URL + Method 均相同的 pending 请求；
- **configRewrite**：`Authorization`（含小写 `authorization`、AxiosHeaders 实例）已存在时不会被覆盖，仅未设置时注入；
- **onError 形状**：`error.status ?? error.response?.status` 为 HTTP 状态码；`error.response?.data?.message` 优先于 `error.message`；
- **业务错误信息**：普通 JSON 错误读取 `message`，缺失时回退「请求处理失败」；
- **Blob 下载识别**：`responseType: 'blob'` 且响应 `Content-Type` 含 `json` 时，先用 `JSON.parse(await data.text())` 替换 `data`，再走统一业务码校验：失败 reject `BusinessError`（`message` 取 `message` / `msg`，`code` 为业务码），成功返回解析后的 JSON 对象（不再是 Blob）；正常文件不受影响；
- **BusinessError**：业务码非 0/200 时抛出，`error.name === 'BusinessError'`，`error.code` 为后端业务码，`error.response` 为原始 Axios 响应；
- **`vue-install:managed` 标记**：文件头部标记标识本文件由脚手架托管，`configRewrite`/`onError` 的后续集成（UI 提示、401 跳转、Token 注入）只改写带标记的文件；自行重写请求封装时移除该标记。

## 典型用法

```ts
import request, { BusinessError, cancelRequest, requestLoading } from '@/utils/request'

// 基础请求（raw=false 时直接拿到 data）
const users = await request.get('/users')

// 竞态防护（频繁切换 Tab / 筛选）
const res = await request.get('/list', { abortPrevious: true, requestId: Symbol('list') })

// 发出前改写配置（在 index.ts 的 createRequest options 中）
configRewrite: (config) => {
  /* 注入 Token */ return config
}

// 下载文件：HTTP 200 但服务器返回 JSON 错误时会被 reject，不会误保存为文件
try {
  const blob = await request.get('/export/excel', { responseType: 'blob' })
  saveAs(blob, 'export.xlsx')
} catch (error) {
  // error 为 BusinessError：error.message 可直接展示，error.code 为业务码
  // 可通过 error instanceof BusinessError 进一步区分
}
```

## 扩展点

- **baseURL**：改 `index.ts` 默认导出处的 `axiosConfig.baseURL`（读 `import.meta.env.VITE_SERVICE_BASE_URL`）；
- **401 处理**：装了 pinia/router 的项目由脚手架自动注入 onError 401 分支（取消全部请求 + 跳登录）；未装时为空实现，自行补充；
- **UI 错误提示**：安装 UI 库后由脚手架注入对应组件的 notification / toast 调用（ant-design-vue / antdv-next / antdv-next-mobile / element-plus / vant 五种形态）。
