const key = Symbol('keepAlive')

export const useKeepAlive = () => {
  const injectStore = inject(key, undefined)
  if (injectStore) return injectStore as never

  const include = ref<string[]>([])

  function keepAlive(name: string) {
    include.value = [...include.value, name]
  }
  function unKeepAlive(name: string) {
    include.value = include.value.filter((item) => item !== name)
  }
  function clearKeepAlive() {
    include.value = []
  }

  const store = {
    clearKeepAlive,
    include,
    keepAlive,
    unKeepAlive,
  }

  provide(key, store as any)

  return store
}

export default useKeepAlive
