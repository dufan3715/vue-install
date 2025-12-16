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
  }
}

export interface CreateRequestOptions {
  axiosConfig?: CreateAxiosDefaults
  maxConcurrent?: number // 最大并发请求数
  onError?: (error: {
    config?: InternalAxiosRequestConfig
    message?: string
    request?: any
    response?: AxiosResponse
    status?: number
  }) => void
  tokenGetter?: () => null | string
}

/**
 * 创建请求实例（解耦接口请求与错误提示、路由跳转）
 * @param options - 创建请求实例的配置项
 * @param options.axiosConfig - axios的配置项
 * @param options.maxConcurrent - 最大并发请求数
 * @param options.onError - 请求失败的回调函数
 * @param options.tokenGetter - 获取token的函数
 * @returns - 创建的axios请求实例、全局请求loading、取消请求的函数
 */
export function createRequest(options: CreateRequestOptions = {}) {
  const { axiosConfig, maxConcurrent = 6, onError, tokenGetter } = options

  // 创建axios实例
  const instance = axios.create(axiosConfig)

  // 响应式的全局loading状态
  const requestLoading = ref(false)

  // 存储所有请求
  const requests = new Map<symbol, AxiosRequestConfig>()

  // 请求队列（超过并发量后等待中的请求）
  const requestQueue: Array<() => void> = []

  // 防抖定时器
  let loadingDebounceTimer: null | number = null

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

  // 请求拦截器
  instance.interceptors.request.use((config) => {
    const token = tokenGetter?.()
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }

    // 为每个请求创建唯一的requestId（如果没有提供）
    const requestId = config.requestId || Symbol()
    config.requestId = requestId

    // 创建AbortController用于取消请求
    const controller = new AbortController()
    config.signal = controller.signal
    config.cancel = () => controller.abort()

    // 返回一个Promise，它将在队列中等待执行
    return new Promise<InternalAxiosRequestConfig>((resolve) => {
      start(requestId, config, () => {
        resolve(config)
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
        await onError?.({ response })
        return Promise.reject(new Error(errorMessage))
      }
      return config.raw ? response : data
    },
    async (error) => {
      const config: AxiosRequestConfig | undefined = error.config
      complete(config?.requestId)
      if (config?.signal?.aborted || config?.ignoreError) {
        return Promise.reject(error)
      }
      onError?.(error)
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
    baseURL: import.meta.env.VITE_REQUEST_BASE_URL, // '/api'
    timeout: 30000,
  },
  onError(error) {
    // const { response, status } = error
    // const message = response?.data?.message || error.message
    // notification.error({
    //   description: message,
    //   message: 'Error',
    // })
    // if (status === 401 || response?.data.code === 401) {
    //   cancelRequest()
    //   router.replace({
    //     path: '/login',
    //     query: { redirect: encodeURIComponent(window.location.href) },
    //   })
    // }
  },
  // tokenGetter: getToken,
})

export default request
