declare namespace API {
  export interface Body<T = any> {
    code: number
    data: T
    message: string
  }
  export type Res<T = any> = Promise<Body<T>>
}
