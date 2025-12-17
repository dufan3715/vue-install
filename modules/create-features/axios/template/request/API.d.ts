declare namespace API {
  export interface DataType<T = any> {
    code: number
    data: T
    message: string
  }
  export type Res<T = any> = Promise<DataType<T>>
}
