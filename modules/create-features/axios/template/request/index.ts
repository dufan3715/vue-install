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
     * cancel
     */
    cancel?: () => void
    /**
     * 忽略报错提示
     */
    ignoreError?: boolean
    /**
     * 忽略loading
     */
    ignoreLoading?: boolean
    /**
     * 是否返回原始数据，请求响应默认返回response.data
     */
    raw?: boolean
    /**
     * 请求ID，用于取消请求
     */
    requestId?: symbol
    /**
     * 是否在新请求发起时自动取消上一个同URL+Method的pending请求，
     * 用于解决同一接口快速频繁调用，因参数不同导致接口耗时差异，响应返回无序的问题
     */
    abortPrevious?: boolean
  }
}

export interface CreateRequestOptions {
  axiosConfig?: CreateAxiosDefaults
  configRewrite?: (config: InternalAxiosRequestConfig) => InternalAxiosRequestConfig
  maxConcurrent?: number // 最大并发请求数
  onError?: (error: {
    config?: InternalAxiosRequestConfig
    message?: string
    request?: any
    response?: AxiosResponse
    status?: number
  }) => void
}

/**
 * 创建请求实例（解耦接口请求与错误提示、路由跳转）
 * @param options - 创建请求实例的配置项
 * @param options.axiosConfig - axios的配置项
 * @param options.maxConcurrent - 最大并发请求数
 * @param options.onError - 请求失败的回调函数
 * @param options.configRewrite - axiosConfig包装函数 * @returns - 创建的axios请求实例、全局请求loading、取消请求的函数
 */
export function createRequest(options: CreateRequestOptions = {}) {
  const { axiosConfig, maxConcurrent = 6, onError, configRewrite } = options

  // 创建axios实例
  const instance = axios.create(axiosConfig)

  // 响应式的全局loading状态
  const requestLoading = ref(false)

  // 存储所有请求
  const requests = new Map<symbol, AxiosRequestConfig>()

  // 请求队列（超过并发量后等待中的请求）
  const requestQueue: Array<() => void> = []

  // 防抖定时器
  let loadingDebounceTimer: null | ReturnType<typeof setTimeout> = null

  /**
   * 更新loading状态
   */
  function updateLoading() {
    // 清除之前的防抖定时器
    if (loadingDebounceTimer) {
      clearTimeout(loadingDebounceTimer)
      loadingDebounceTimer = null
    }
    if (Array.from(requests.values()).filter((req) => !req.ignoreLoading).length > 0) {
      requestLoading.value = true
    } else {
      loadingDebounceTimer = setTimeout(() => {
        requestLoading.value = false
        loadingDebounceTimer = null
      }, 300)
    }
  }

  /**
   * 执行队列中的下一个请求
   */
  function runNextRequest() {
    requestQueue.shift()?.()
  }

  /**
   * 请求开始
   */
  function start(requestId: symbol, config: AxiosRequestConfig, nextRequest: () => void) {
    requests.set(requestId, config)
    if (requests.size < maxConcurrent) {
      nextRequest()
    } else {
      requestQueue.push(nextRequest)
    }
    updateLoading()
  }

  /**
   * 请求完成
   */
  function complete(requestId?: symbol) {
    if (requestId) {
      requests.delete(requestId)
    }
    runNextRequest()
    updateLoading()
  }

  /**
   * 取消请求
   * @param requestId 可选，如果不传则取消所有请求
   */
  function cancelRequest(requestId?: symbol): void {
    if (requestId) {
      const config = requests.get(requestId)
      if (config) {
        config.cancel?.()
        complete(requestId)
      }
    } else {
      requests.forEach((config) => config.cancel?.())
      requests.clear()
      requestQueue.length = 0
      updateLoading()
    }
  }

  /**
   * 取消上一个同URL+Method的pending请求（解决列表页快速切换条件导致响应竞速）
   */
  function abortPreviousRequest(config: AxiosRequestConfig) {
    const { url, method, abortPrevious } = config
    if (!abortPrevious || !url) return

    const targetMethod = (method || 'get').toLowerCase()
    for (const [id, pendingConfig] of requests) {
      const pendingMethod = (pendingConfig.method || 'get').toLowerCase()
      if (pendingConfig.url === url && pendingMethod === targetMethod) {
        pendingConfig.cancel?.()
        requests.delete(id)
      }
    }
    updateLoading()
  }

  // 请求拦截器
  instance.interceptors.request.use((config) => {
    // 为每个请求创建唯一的requestId（如果没有提供）
    const requestId = config.requestId || Symbol()

    // 创建AbortController用于取消请求
    const controller = new AbortController()

    const mergedConfig =
      typeof configRewrite === 'function'
        ? configRewrite({
            ...config,
            cancel: () => controller.abort(),
            requestId,
            signal: controller.signal,
          })
        : config

    abortPreviousRequest(mergedConfig)

    // 返回一个Promise，它将在队列中等待执行
    return new Promise<InternalAxiosRequestConfig>((resolve) => {
      start(requestId, mergedConfig, () => {
        resolve(mergedConfig)
      })
    })
  })

  // 响应拦截器
  instance.interceptors.response.use(
    async (response: AxiosResponse) => {
      const { config, data } = response
      complete(config.requestId)
      // 处理业务状态码
      if (data.code !== 0) {
        const errorMessage = data.message
        if (!config?.ignoreError) {
          onError?.({ response })
        }
        return Promise.reject(new Error(errorMessage))
      }
      return config.raw ? response : data
    },
    async (error) => {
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
