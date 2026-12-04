---
name: pinia
description: 本项目的用户状态管理（src/stores/useUserStore）速查：userInfo 惰性获取机制、getUserInfo 缓存与竞态防护、logout 行为。涉及登录态、用户信息获取/刷新/清除、退出登录、路由跳转时查阅。
---

# Pinia 用户状态管理（src/stores/useUserStore）

## API 速查

| 导出           | 类型        | 说明                                                               |
| -------------- | ----------- | ------------------------------------------------------------------ |
| `useUserStore` | Setup Store | 用户信息、获取/登出（默认导出同源）                                |
| `UserInfo`     | type        | 用户信息形状（id/name/avatar/roles/permissions/mobile 等开放字段） |

Store 成员：

| 成员                       | 形态                                                | 说明                                  |
| -------------------------- | --------------------------------------------------- | ------------------------------------- |
| `userInfo`                 | `customRef<UserInfo \| undefined>`                  | 响应式用户信息                        |
| `getUserInfo(options?)`    | `async (options?: { force?: boolean }) => UserInfo` | 获取用户信息（带缓存与并发去重）      |
| `removeUserInfo()`         | `() => void`                                        | 清空用户信息                          |
| `logout(to?, isRedirect?)` | `async (to?: string, isRedirect?: boolean) => void` | 登出（调 httpLogout、清 Token、跳转） |

## 行为契约

- **惰性获取**：`userInfo` 读取时若未获取且存在 Token，自动触发 `getUserInfo()`（customRef get 内驱动）；
- **缓存语义**：`getUserInfo()` 已有值时直接返回，不发请求；并发多次调用共享同一个 in-flight Promise；
- **force 刷新竞态防护**：`{ force: true }` 递增内部请求序号，在途旧响应返回时序号不匹配则丢弃，不覆盖新数据；
- **logout 行为**：先快照 `mobile`（供登录页回显）→ 调 `httpLogout()`（无论成败）→ 清 Token → 清用户信息 → 跳转；`to === '/login'` 且当前不在登录页时，`isRedirect` 为 true 则携带 `redirect`（原始地址）与 `mobile` query；
- **依赖降级**：未安装 vue-router 时 `router` 为 `null`（跳过跳转）；`httpLogout` / `removeToken` 不存在时跳过调用——独立安装 pinia 后手动补 `@/utils/authToken` 可恢复完整行为；后续安装 Axios 会自动补齐 `@/api/user` 并恢复真实导入；
- **错误边界**：`getUserInfo` 内请求异常静默（401/网络错误由 request 拦截器统一处理）。

## 典型用法

```ts
import { useUserStore } from '@/stores/useUserStore'

const userStore = useUserStore()

// 组件内读取（首次读取且有 Token 时自动拉取）
const name = computed(() => userStore.userInfo?.name)

// 强制刷新（丢弃缓存与在途旧响应）
await userStore.getUserInfo({ force: true })

// 退出登录并回跳原地址
await userStore.logout('/login', true)
```

## 扩展点

- **用户信息形状**：`UserInfo` 开放索引签名，按后端返回直接扩展字段；
- **新增 Store**：同目录下按 Setup Store 风格新建 `useXxxStore.ts`，头部带 `@file` JSDoc。
