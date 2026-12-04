# 功能说明

## 基础功能

创建时可组合：

| 功能                   | 内容                                         |
| ---------------------- | -------------------------------------------- |
| Vue Router             | 文件路由、守卫、页面 meta 布局               |
| Pinia                  | 用户 Store、Token 生命周期                   |
| Axios                  | 请求封装、并发控制、取消、401、Blob 错误识别 |
| vue-i18n               | 语言包、LocaleSwitcher、antd/移动端 locale   |
| Theme                  | light/dark/system、ThemeSwitcher、FOUC 防护  |
| JSX                    | Vue JSX / TSX                                |
| Tailwind / Less / Sass | 按需选择样式方案                             |

Axios 统一返回 `API.Body<T>`，API 函数声明 `API.Res<T>` 后直接写：

```ts
export const fetchUserInfo = (): API.Res<UserInfo> => {
  return request.get('/user/info')
}
```

## 浏览器兼容基线

- 默认（Vite 8）：Chrome 111+ / Edge 111+ / Firefox 114+ / Safari 16.4+
- 选择 Tailwind CSS 4：Firefox 提升到 128+
- Element Plus、Vant、Antdv Next Mobile 的官方最低要求低于默认基线
- 项目会按实际选择在 `index.html` 注入对应基线提示

## UI 组件库

```text
Antdv Next → Antdv Next Mobile → Ant Design Vue → Element Plus → Vant
```

- 单应用默认：Antdv Next
- Monorepo 默认：`pc` = Antdv Next，`h5` = Antdv Next Mobile
- Antdv Next 复用 antd 模板并自动改写包引用
- Antdv Next Mobile 自动配置移动端 viewport、`100dvh`、TabBar/NavBar 与 locale
- 未启用 i18n 时默认 `dayjs.locale('zh-cn')`；启用后由 `watchEffect` 同步 locale

## Pro 高级组件

| UI 库             | Pro 包                          |
| ----------------- | ------------------------------- |
| Antdv Next        | `@qin-ui/antdv-next-pro`        |
| Antdv Next Mobile | `@qin-ui/antdv-next-mobile-pro` |
| Ant Design Vue    | `@qin-ui/antd-vue-pro`          |
| Element Plus      | `@qin-ui/element-plus-pro`      |
| Vant              | `@qin-ui/vant-pro`              |

选择 Pro 后会写入依赖、包裹 `ProComponentProvider`，并自动执行一次精确版本：

```bash
npx --yes @qin-ui/antdv-next-pro@<version> init-ai
```

失败不会阻塞创建，可手动执行：

```bash
pnpm exec @qin-ui/antdv-next-pro init-ai
```

Monorepo 在根目录按包去重执行，合并到根 `AGENTS.md`。

组件 API 与示例见 [ProComponents 文档](https://dufan3715.github.io/pro-components/)。

## Monorepo

```text
apps/pc    → Antdv Next
apps/h5    → Antdv Next Mobile
shared/    → 跨应用共享代码
```

```bash
pnpm install

# 启动子应用（pc / h5）
pnpm -F ./apps/pc dev
pnpm -F ./apps/h5 dev

# 构建子应用
pnpm -F ./apps/pc build
pnpm -F ./apps/h5 build

# 全仓代码检查
pnpm -w lint
```

## 创建组件与 Hook

CLI 还支持：

- **MaskText**：文本脱敏组件
- **useDict**：字典查询 Hook，含 `getOption` / `getLabel`
