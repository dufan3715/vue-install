### 网络请求（Axios）

- 所有请求必须通过 `src/utils/request` 封装，禁止在组件中直接使用 axios。
- 页面/业务接口定义在 `views/<camelCase>/api/index.ts`；全局通用或跨页面接口定义在 `src/api/<module>.ts`，均导出请求函数与类型；页面/组件只调用 API 函数。
- 请求函数必须声明入参/返回类型，统一使用 `API.Body<T>` / `API.Res<T>`；声明 `API.Res<T>` 后可直接 `return request.get('/x')`，TypeScript 会从返回上下文推断响应类型；禁止 `any` 或裸 `Promise<any>`。
- 统一错误处理：业务错误给用户可理解提示；401/403 按封装逻辑处理，不重复造轮子。
- 并发、取消、超时等能力使用封装提供的机制；禁止绕过拦截器。
- 下载文件使用 `request({ responseType: 'blob' })`；若 `Content-Type` 为 JSON，封装会先把 Blob 解析为 JSON 再走统一业务码校验（失败 reject `Error`，成功返回 JSON 对象），禁止直接把 Blob 当文件保存。
