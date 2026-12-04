/**
 * @file Axios 请求响应通用类型声明
 * @description
 * 与 request 封装同目录，定义服务端统一返回结构 API.Body 及 Promise 泛型 API.Res。
 * 该文件为全局声明，随 axios 功能一起安装；未安装 axios 的项目不存在此类型。
 */

declare namespace API {
  /**
   * 服务端统一响应结构体
   * @description 业务成功码默认 0 / 200；错误文案统一使用 message 字段
   */
  export interface Body<T = any> {
    /** 业务状态码 */
    code: number
    /** 业务数据 */
    data: T
    /** 提示/错误文案；后端字段不一致时由使用方自行调整本类型与拦截器 */
    message?: string
    /** 部分后端的错误文案字段别名 */
    msg?: string
  }

  /**
   * 服务端响应 Promise 类型
   * @description 请求方法统一返回 Promise<API.Body<T>>
   */
  export type Res<T = any> = Promise<Body<T>>
}
