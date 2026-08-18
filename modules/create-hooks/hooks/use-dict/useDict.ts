/**
 * @file 数据字典 Hook (useDict)
 * @description
 * 统一获取后端数据字典列表并建立缓存，提供 isLoaded 状态标记与 getOption/getLabel 辅助查询方法，
 * 支持在组件挂载时并发合并请求同一批字典 Key。
 *
 * @example
 * ```ts
 * import { useDict } from '@/hooks/useDict'
 * const { gender, orderStatus } = useDict('gender', 'orderStatus')
 *
 * // 获取标签
 * const label = gender.value.getLabel('1')
 * ```
 */

import { nextTick, shallowRef, type ShallowRef } from 'vue'
import { getDictList } from '@/api/config'

const dictMap = new Map()

export type DictOption = { label: string; value: string | number; [x: string]: any }

/**
 * 带有 isLoaded / getOption / getLabel 辅助方法的字典数组
 */
export type DictArray = DictOption[] & {
  /** 是否已获取到字典数据 */
  isLoaded: boolean
  /** 根据 value 获取字典项，参数为数组时返回数组 */
  getOption(value?: string | number): DictOption | undefined
  getOption(value?: (string | number)[]): DictOption[]
  /** 根据 value 获取 label，参数为数组时返回数组 */
  getLabel(value?: string | number): string | undefined
  getLabel(value?: (string | number)[]): (string | undefined)[]
}

/**
 * 创建带有 getOption / getLabel 方法的字典数组
 */
function createDictArray(items: DictOption[] = []): DictArray {
  const arr = [...items] as DictArray
  arr.isLoaded = false

  arr.getOption = function (this: DictOption[], value?: string | number | (string | number)[]) {
    if (value === undefined || value === null) return undefined
    if (Array.isArray(value)) {
      return value.map((v) => this.find((item) => String(item.value) === String(v))).filter(Boolean)
    }
    return this.find((item) => String(item.value) === String(value))
  } as DictArray['getOption']

  arr.getLabel = function (this: DictOption[], value?: string | number | (string | number)[]) {
    if (value === undefined || value === null) return undefined
    if (Array.isArray(value)) {
      return value.map((v) => this.find((item) => String(item.value) === String(v))?.label)
    }
    return this.find((item) => String(item.value) === String(value))?.label
  } as DictArray['getLabel']

  return arr
}

/**
 * 获取字典数据
 */
export function useDict(): Record<string, never>
export function useDict<T extends string>(...args: T[]): { [K in T]: ShallowRef<DictArray> }
export function useDict<T extends string>(...args: T[]) {
  if (args.length === 0) return {}

  const dictionary = Object.fromEntries(
    args.map((dictType) => [dictType, shallowRef<DictArray>(createDictArray())]),
  ) as { [K in T]: ShallowRef<DictArray> }

  nextTick(() => {
    const keys = args.reduce((pre, key) => {
      if (dictMap.has(key)) {
        dictionary[key]!.value = createDictArray(dictMap.get(key))
        dictionary[key]!.value.isLoaded = true
        return pre
      }
      return [...pre, key]
    }, [] as string[])

    if (keys.length > 0 && typeof getDictList === 'function') {
      getDictList({ keys: keys.join(',') })
        .then((res: any) => {
          res.data?.forEach((item: any) => {
            const options = item.data || []
            if ((dictionary as any)[item.name]) {
              ;(dictionary as any)[item.name].value = createDictArray(options)
              ;(dictionary as any)[item.name].value.isLoaded = true
            }
            dictMap.set(item.name, options)
          })
        })
        .catch((_err: any) => {
          // 静默容错
        })
    }
  })

  return dictionary
}

export default useDict
