interface ViteTypeOptions {
  // 添加这行代码，你就可以将 ImportMetaEnv 的类型设为严格模式，
  // 这样就不允许有未知的键值了。
  strictImportMetaEnv: unknown
}

interface ImportMetaEnv {
  /**
   * vite部署应用时的基本 URL
   */
  readonly BASE_URL: string
  /**
   * 后端接口服务请求代理前缀
   */
  readonly VITE_SERVICE_BASE_URL: string
  /**
   * 后端接口服务地址
   */
  readonly VITE_SERVICE_URL: number
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

