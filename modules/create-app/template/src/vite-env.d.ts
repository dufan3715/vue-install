interface ViteTypeOptions {
  strictImportMetaEnv: unknown
}

interface ImportMetaEnv {
  /**
   * 后端接口服务请求代理前缀
   */
  readonly VITE_SERVICE_BASE_URL: string
  /**
   * 后端接口服务地址
   */
  readonly VITE_SERVICE_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
