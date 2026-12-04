### 路由（Vue Router）

- 页面目录/文件使用 lowerCamelCase（如 `views/userProfile/index.vue`）；错误码等框架约定目录除外。
- 页面通过 `definePage` 声明路由元信息：`meta.title` 必填；底部导航/菜单需要时补 `meta.order`、`meta.icon`。
- 路由 path 需要 kebab-case 时，通过 `definePage({ path: '/user-profile' })` 显式覆盖。
- 需要隐藏整个布局使用 `meta.layout: false`；只隐藏部分区域使用对象形态（如 `{ header: false }`）。
- 页面组件按路由自动懒加载；禁止在 `views/` 中同步导入其他页面。
- 跳转优先使用命名路由或路径常量；禁止直接拼接未经编码的用户输入。
- 登录/权限守卫必须处理回跳参数，`redirect` 仅允许同源站内路径，禁止开放重定向。
- 守卫必须可重入、无副作用；异步守卫需处理失败并给出兜底。
