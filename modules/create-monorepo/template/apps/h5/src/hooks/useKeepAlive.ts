/**
 * @file 路由组件缓存控制 Hook (useKeepAlive)
 * @description
 * 统一管理 `<keep-alive>` 缓存的组件名称列表，支持动态缓存、移除缓存及清空缓存。
 *
 * @example
 * ```ts
 * import useKeepAlive from '@/hooks/useKeepAlive'
 * const { include, keepAlive, unKeepAlive, clearKeepAlive } = useKeepAlive()
 *
 * // 缓存某个组件
 * keepAlive('HomeView')
 * ```
 */

import { inject, provide, ref, type Ref } from 'vue'

const key = Symbol('keepAlive')

/**
 * KeepAlive Store 结构
 * @description 维护缓存组件名列表及增删清空方法
 */
export interface KeepAliveStore {
  clearKeepAlive: () => void
  include: Ref<string[]>
  keepAlive: (name: string) => void
  unKeepAlive: (name: string) => void
}

/**
 * 获取 KeepAlive 缓存控制 Hook
 * @description 首次调用创建并 provide 独立 store，后续调用复用同一实例
 * @returns KeepAlive 缓存控制方法
 */
export const useKeepAlive = (): KeepAliveStore => {
  const injectStore = inject<KeepAliveStore | undefined>(key, undefined)
  if (injectStore) return injectStore

  const include = ref<string[]>([])

  function keepAlive(name: string) {
    if (!include.value.includes(name)) {
      include.value = [...include.value, name]
    }
  }

  function unKeepAlive(name: string) {
    include.value = include.value.filter((item) => item !== name)
  }

  function clearKeepAlive() {
    include.value = []
  }

  const store: KeepAliveStore = {
    clearKeepAlive,
    include,
    keepAlive,
    unKeepAlive,
  }

  provide(key, store)

  return store
}

export default useKeepAlive
