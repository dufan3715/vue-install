/* vue-install:managed */
/**
 * @file Axios HTTP 请求封装模块
 * @description
 * 提供企业级 Axios 请求封装，支持：
 * - 响应式全局 Loading 与防抖优化
 * - 最大并发数控制与请求队列调度机制（排队请求被取消时 reject CanceledError，Promise 不会挂起）
 * - 重复/同路由请求自动取消 (abortPrevious)
 * - 统一响应拦截与业务状态码统一处理（默认 code === 0 || code === 200 视为业务成功）
 * - 错误拦截与 UI 消息提示解耦
 *
 * 注意：文件头部的 `vue-install:managed` 标记用于标识本文件由脚手架生成并托管，
 * 脚手架的后续集成（UI 提示/401 跳转/Token 注入）只修改带此标记的文件。
 * 若自行重写请求封装，请移除该标记，脚手架将不再改写此文件。
 */

import type {
  AxiosRequestConfig,
  AxiosResponse,
  CreateAxiosDefaults,
  InternalAxiosRequestConfig,
} from 'axios'

import axios from 'axios'
import { ref } from 'vue'

declare module 'axios' {
  export interface AxiosRequestConfig {
    /**
     * 手动取消请求的方法
     */
    cancel?: () => void
    /**
     * 忽略报错提示（用于自定义错误处理流程）
     */
    ignoreError?: boolean
    /**
     * 忽略全局 loading 状态统计
     */
    ignoreLoading?: boolean
    /**
     * 是否返回原始 AxiosResponse 对象，默认仅返回 response.data
     */
    raw?: boolean
    /**
     * 请求唯一 ID，用于精准取消和生命周期追踪
     */
    requestId?: symbol
    /**
     * 发起新请求时自动取消同 URL + Method 的在途请求
     */
    abortPrevious?: boolean
  }
}

export interface CreateRequestOptions {
  /** Axios 默认创建配置 */
  axiosConfig?: CreateAxiosDefaults
  /** 配置改写钩子（用于动态追加 Token 或自定义 Header） */
  configRewrite?: (config: InternalAxiosRequestConfig) => InternalAxiosRequestConfig
  /** 最大网络并发请求数（默认 6） */
  maxConcurrent?: number
  /** 请求失败时的统一回调 */
  onError?: (error: {
    config?: InternalAxiosRequestConfig
    message?: string
    request?: any
    response?: AxiosResponse
    status?: number
  }) => void
}

/**
 * 创建 Axios 请求实例
 * @param options - 创建请求实例的配置项
 * @returns 包含 request 实例、全局 requestLoading 状态及 cancelRequest 方法的对象
 */
export function createRequest(options: CreateRequestOptions = {}) {
  const { axiosConfig, maxConcurrent = 6, onError, configRewrite } = options

  // 创建 Axios 实例
  const instance = axios.create(axiosConfig)

  // 响应式全局 Loading
  const requestLoading = ref(false)

  // 活跃中正在发送请求的集合
  const activeRequests = new Map<symbol, AxiosRequestConfig>()

  // 排队等待执行的请求队列（保存 resolve/reject 以便在排队阶段取消时安全拒绝 Promise）
  const requestQueue: Array<{
    requestId: symbol
    config: AxiosRequestConfig
    execute: () => void
    reject: (reason?: any) => void
  }> = []

  // Loading 防抖定时器
  let loadingDebounceTimer: null | ReturnType<typeof setTimeout> = null

  /**
   * 更新全局 Loading 状态
   */
  function updateLoading() {
    if (loadingDebounceTimer) {
      clearTimeout(loadingDebounceTimer)
      loadingDebounceTimer = null
    }

    const hasLoadingRequests =
      Array.from(activeRequests.values()).some((req) => !req.ignoreLoading) ||
      requestQueue.some((item) => !item.config.ignoreLoading)

    if (hasLoadingRequests) {
      requestLoading.value = true
    } else {
      loadingDebounceTimer = setTimeout(() => {
        requestLoading.value = false
        loadingDebounceTimer = null
      }, 300)
    }
  }

  /**
   * 启动下一个排队请求
   */
  function runNext() {
    if (activeRequests.size < maxConcurrent && requestQueue.length > 0) {
      const next = requestQueue.shift()
      if (next) {
        activeRequests.set(next.requestId, next.config)
        next.execute()
      }
    }
  }

  /**
   * 创建取消错误对象
   * 统一使用 axios 的 CanceledError（携带 __CANCEL__ 标记，code 为 ERR_CANCELED），
   * 保证主动取消（排队取消/取消全部）与 AbortController 取消可以被
   * 同一个 API `axios.isCancel(err)` 识别；环境不支持时退化为手工标记
   */
  function createAbortError(): Error {
    const CanceledError = (axios as unknown as { CanceledError?: new (m?: string) => Error })
      .CanceledError
    if (typeof CanceledError === 'function') {
      return new CanceledError('Request aborted')
    }
    const err = new Error('Request aborted') as Error & { __CANCEL__?: boolean }
    err.name = 'CanceledError'
    err.__CANCEL__ = true
    return err
  }

  /**
   * 请求开始调度
   */
  function scheduleRequest(
    requestId: symbol,
    config: AxiosRequestConfig,
    execute: () => void,
    reject: (reason?: any) => void,
  ) {
    if (activeRequests.size < maxConcurrent) {
      activeRequests.set(requestId, config)
      execute()
    } else {
      requestQueue.push({ requestId, config, execute, reject })
    }
    updateLoading()
  }

  /**
   * 请求结束清理
   */
  function complete(requestId?: symbol) {
    if (requestId) {
      activeRequests.delete(requestId)
    }
    runNext()
    updateLoading()
  }

  /**
   * 取消请求
   * @param requestId 可选，不传时取消所有进行中及排队中的请求
   */
  function cancelRequest(requestId?: symbol): void {
    if (requestId) {
      const config = activeRequests.get(requestId)
      if (config) {
        config.cancel?.()
        activeRequests.delete(requestId)
      }
      const queueIndex = requestQueue.findIndex((item) => item.requestId === requestId)
      if (queueIndex !== -1) {
        const queuedItem = requestQueue[queueIndex]
        if (queuedItem) {
          queuedItem.config.cancel?.()
          queuedItem.reject(createAbortError())
          requestQueue.splice(queueIndex, 1)
        }
      }
      runNext()
      updateLoading()
    } else {
      activeRequests.forEach((config) => config.cancel?.())
      activeRequests.clear()
      requestQueue.forEach((item) => {
        item.config.cancel?.()
        item.reject(createAbortError())
      })
      requestQueue.length = 0
      updateLoading()
    }
  }

  /**
   * 取消上一个同 URL + Method 的请求
   */
  function abortPreviousRequest(config: AxiosRequestConfig) {
    const { url, method, abortPrevious } = config
    if (!abortPrevious || !url) return

    const targetMethod = (method || 'get').toLowerCase()

    // 检查活跃请求
    for (const [id, pendingConfig] of activeRequests) {
      const pendingMethod = (pendingConfig.method || 'get').toLowerCase()
      if (pendingConfig.url === url && pendingMethod === targetMethod) {
        pendingConfig.cancel?.()
        activeRequests.delete(id)
      }
    }

    // 检查排队请求
    for (let i = requestQueue.length - 1; i >= 0; i--) {
      const item = requestQueue[i]
      if (!item) continue
      const pendingMethod = (item.config.method || 'get').toLowerCase()
      if (item.config.url === url && pendingMethod === targetMethod) {
        item.config.cancel?.()
        item.reject(createAbortError())
        requestQueue.splice(i, 1)
      }
    }

    runNext()
    updateLoading()
  }

  // 请求拦截器
  instance.interceptors.request.use((config) => {
    const requestId = config.requestId || Symbol('request_id')
    const controller = new AbortController()

    let mergedConfig: InternalAxiosRequestConfig = {
      ...config,
      cancel: () => controller.abort(),
      requestId,
      signal: controller.signal,
    }

    if (typeof configRewrite === 'function') {
      mergedConfig = configRewrite(mergedConfig)
    }

    abortPreviousRequest(mergedConfig)

    return new Promise<InternalAxiosRequestConfig>((resolve, reject) => {
      scheduleRequest(
        requestId,
        mergedConfig,
        () => {
          resolve(mergedConfig)
        },
        reject,
      )
    })
  })

  // 响应拦截器
  instance.interceptors.response.use(
    (response: AxiosResponse) => {
      const { config, data } = response
      complete(config.requestId)

      // 业务状态码校验（根据实际后端约定，默认 0 或 200 为成功）
      if (
        data &&
        typeof data === 'object' &&
        'code' in data &&
        data.code !== 0 &&
        data.code !== 200
      ) {
        const errorMessage = data.message || '请求处理失败'
        if (!config?.ignoreError) {
          onError?.({
            config,
            message: errorMessage,
            response,
            status: response.status,
          })
        }
        return Promise.reject(new Error(errorMessage))
      }
      return config.raw ? response : data
    },
    (error) => {
      const config: AxiosRequestConfig | undefined = error.config
      complete(config?.requestId)

      if (!config?.signal?.aborted && !config?.ignoreError) {
        onError?.(error)
      }
      return Promise.reject(error)
    },
  )

  return {
    cancelRequest,
    request: instance,
    requestLoading,
  }
}

export const { cancelRequest, request, requestLoading } = createRequest({
  axiosConfig: {
    baseURL: import.meta.env.VITE_SERVICE_BASE_URL, // '/api'
    timeout: 30000,
  },
})

export default request
