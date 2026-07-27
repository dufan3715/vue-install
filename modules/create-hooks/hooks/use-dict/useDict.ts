import { getDictList } from '@/api/config'

const dictMap = new Map()

export type DictOption = { label: string; value: string; [x: string]: any }

/**
 * 带有 isLoaded / getOption / getLabel 辅助方法的字典数组
 *
 * @example
 * const { status } = useDict('status')
 * status.value.isLoaded              // => boolean（是否已获取到字典数据）
 * status.value.getOption('1')        // => DictOption | undefined
 * status.value.getLabel('1')         // => string | undefined
 * status.value.getOption(['1','2'])  // => DictOption[]
 * status.value.getLabel(['1','2'])   // => (string | undefined)[]
 */
export type DictArray = DictOption[] & {
  /** 是否已获取到字典数据 */
  isLoaded: boolean
  /** 根据 value 获取字典项，参数为数组时返回数组 */
  getOption(value?: string): DictOption | undefined
  getOption(value?: string[]): DictOption[]
  /** 根据 value 获取 label，参数为数组时返回数组 */
  getLabel(value?: string): string | undefined
  getLabel(value?: string[]): (string | undefined)[]
}

/**
 * 创建带有 getOption / getLabel 方法的字典数组
 */
function createDictArray(items: DictOption[] = []): DictArray {
  const arr = [...items] as DictArray
  arr.isLoaded = false

  arr.getOption = function (this: DictOption[], value?: string | string[]) {
    if (!value) return undefined
    if (Array.isArray(value)) {
      return value.map((v) => this.find((item) => item.value === v)).filter(Boolean)
    }
    return this.find((item) => item.value === value)
  } as DictArray['getOption']

  arr.getLabel = function (this: DictOption[], value?: string | string[]) {
    if (!value) return undefined
    if (Array.isArray(value)) {
      return value.map((v) => this.find((item) => item.value === v)?.label)
    }
    return this.find((item) => item.value === value)?.label
  } as DictArray['getLabel']

  return arr
}

/**
 * 获取字典数据
 */
export function useDict(): {}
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

    if (keys.length > 0) {
      getDictList({ keys: keys.join(',') }).then((res: any) => {
        res.data?.forEach((item: any) => {
          const options = item.data || []
          ;(dictionary as any)[item.name].value = createDictArray(options)
          ;(dictionary as any)[item.name].value.isLoaded = true
          dictMap.set(item.name, options)
        })
      })
    }
  })

  return dictionary
}

export default useDict
