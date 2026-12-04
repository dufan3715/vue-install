---
name: vue-router
description: 本项目路由（src/router）速查：文件系统路由（unplugin-vue-router）、definePage 页面元信息、meta.layout 布局控制、authRequired 鉴权守卫、URL Token 解析。涉及新增页面、配路由、控制布局显示、登录鉴权跳转时查阅。
---

# Vue Router 路由（src/router）

## 路由生成方式

**文件系统路由**（unplugin-vue-router）：`src/views` 下的 `.vue` 文件自动成为路由，无需手写路由表。

```
views/
├── home/index.vue       → /home
├── about/index.vue      → /about
├── users/[id].vue       → /users/:id（动态段）
├── users/[...all].vue   → /users/:all（catch-all）
└── error/404/index.vue  → /error/404
```

排除规则：`**/components/**` 不生成路由。路径类型定义生成在 `src/router/route-map.d.ts`（自动产物，已配置格式化忽略）。

## 页面元信息（definePage 宏）

```ts
definePage({
  name: 'UserDetail',
  meta: {
    title: '用户详情', // 页面标题（Sider 菜单显示，无 title 的路由不出现在菜单）
    icon: 'home', // 菜单图标 key
    order: 1, // 菜单排序权重（升序，默认 999）
    hideInMenu: true, // 不出现在侧边栏菜单
    authRequired: true, // 需要登录 Token（见下方守卫）
    layout: false, // 隐藏整个布局（登录页/错误页形态）
  },
})
```

### `meta.layout` 布局控制（配合 Layout 组件）

| 写法                                           | 行为                                                |
| ---------------------------------------------- | --------------------------------------------------- |
| 不设置                                         | 布局完整显示（默认）                                |
| `layout: false`                                | 隐藏整个布局（header/sider/breadcrumb/footer 全部） |
| `layout: { header: false }`                    | 仅隐藏 header，省略的区块默认显示                   |
| `layout: { header: false, breadcrumb: false }` | 组合隐藏                                            |

对象内可用区块：`header` / `sider` / `breadcrumb` / `footer`（置 `false` 隐藏，仅写需要隐藏的）。

## 行为契约

- **URL Token 解析**：进入携带 `?token=xxx` 的地址时，守卫将 Token 持久化（`setToken`）并以 replace 方式重定向到去除 token 参数的同一地址（不直接变异 `to`）；
- **鉴权守卫**：`to.meta.authRequired` 为真且无 Token 时跳 `/login`，`redirect` query 保存原始地址（router 序列化自动编码；登录页读取 `route.query.redirect` 已是解码后地址，直接跳转）；
- **authToken 降级**：未安装 authToken 模块时 `getToken/setToken` 为 null 实现（守卫照常运行，Token 恒为空）；
- **类型声明**：`RouteMeta` 完整字段定义在 `src/router/router.d.ts`，definePage 的 meta 类型提示来源于此。

## 典型用法

```ts
// 页面内跳转（带类型检查的路径字面量）
const route = useRoute('/users/[id]')
router.push('/home')

// 全屏页面（无布局）
definePage({ meta: { layout: false } })

// 仅隐藏侧边栏的页面
definePage({ meta: { layout: { sider: false } } })
```

## 扩展点

- **菜单可见性**：`hideInMenu`（从菜单隐藏但布局照常）与 `layout: false`（布局整体隐藏）语义独立，按需组合；
- **新增顶层路由结构**：默认路由表在 `router/index.ts`（Layout 嵌套 + login + error 分组）；文件路由接管后 routes 由 `vue-router/auto-routes` 导入，`/` 重定向 `/home` 为唯一手写项。
