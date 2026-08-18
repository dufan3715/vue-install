/**
 * @file 全局后端接口响应数据通用类型声明
 * @description 定义服务端统一返回结构及通用 Promise 响应泛型。
 */

declare namespace API {
  /** 服务端统一响应结构体 */
  export interface Body<T = any> {
    code: number
    data: T
    message: string
  }

  /** 服务端响应 Promise 类型 */
  export type Res<T = any> = Promise<Body<T>>
}
