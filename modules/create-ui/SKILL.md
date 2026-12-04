---
name: ui-layout
description: 本项目 Layout 布局组件（src/components/Layout）速查：插槽清单、meta.layout 布局控制、antd 系 / vant / antdv-next-mobile 三套实现的差异、Header 内 theme/i18n 集成位。涉及调整页面布局结构、Header/Sider/Footer 定制、底部标签栏与面包屑、主题切换组件位置时查阅。
---

# Layout 布局组件（src/components/Layout）

按 UI 库提供三套实现（antd 系含 Sider；vant 为 `van-nav-bar` + `van-tabbar` 结构；antdv-next-mobile 为 `am-nav-bar` + `am-tab-bar` 结构）。组件包裹 App.vue 的 router-view，页面通过路由 meta 控制显示。

## 插槽

| 插槽     | antd 系                             | vant                      | antdv-next-mobile          | 说明                    |
| -------- | ----------------------------------- | ------------------------- | -------------------------- | ----------------------- |
| default  | ✅                                  | ✅                        | ✅                         | 页面内容（router-view） |
| `header` | ✅（含 Breadcrumb + 用户菜单）      | ✅（NavBar：标题 + 返回） | ✅（NavBar：标题 + 返回）  | 顶部区域整体替换        |
| `footer` | ✅                                  | ✅（TabBar：按路由生成）  | ✅（TabBar：一级页面标签） | 底部区域整体替换        |
| `sider`  | ✅（`v-bind:collapsed` 透出折叠态） | —（无侧边栏）             | —（无侧边栏）              | 侧边栏整体替换          |

antd 系的 Header 通过 `locale-switcher` / `theme-switcher` 具名插槽预留集成位（安装 theme/i18n 后自动替换为 ThemeSwitcher / LocaleSwitcher 组件）；antdv-next-mobile 的 Header 另行注入切换器；vant 当前未提供切换器插槽。

## 路由 meta 布局控制

页面用 `definePage` 的 `meta.layout` 控制显示（详见 vue-router skill）：

| 写法                        | 行为                                                                                          |
| --------------------------- | --------------------------------------------------------------------------------------------- |
| 不设置                      | 完整布局                                                                                      |
| `layout: false`             | 整个布局隐藏（登录页/错误页形态）                                                             |
| `layout: { header: false }` | 隐藏指定区块（antd：header/sider/breadcrumb/footer；vant / antdv-next-mobile：header/footer） |

## 行为契约

- **antd 系**：`a-config-provider` 位于 `App.vue` 最外层，包裹 `ProComponentProvider` 与 `Layout`（`layout: false` 页面同样享受主题/语言）；Header 背景/文字通过 `useToken` 绑定 `colorBgContainer` / `colorText`，随明暗主题切换（antd 的 `colorBgHeader` 默认固定深色，不随 algorithm 变化）；Sider 折叠态 `collapsed` 内部管理并通过插槽透出；Sider 菜单由路由表生成（`title` 必有才进菜单，`order` 排序，`hideInMenu` / `layout: false` 剔除）；
- **vant**：content 高度 = `100dvh - header/footer 实测高度`（ResizeObserver 实时跟踪；被 meta 隐藏的区块按 0 计）；header/footer 渲染等待 `router.isReady()` 后进行；
- **antdv-next-mobile**：`am-config-provider` 提升到最外层，用 `algorithm`（`'dark'` / `'default'`）跟随 `currentTheme`；flex 纵向布局，content `flex: 1` + `overflow-y: auto`，无需 JS 测量高度；`am-nav-bar` / `am-tab-bar` 开启 `safe-area` 适配刘海屏与 Home Indicator，配色由 `--am-*` 设计变量驱动；
- **页面间距覆盖**：Layout 对内容区首个子元素的默认 `height/padding` 使用 `:where()` 降低权重，页面根节点普通 class 即可覆盖（如 `.home-page { padding: 20px }`）；
- **主题联动**：安装 theme 后 App.vue 的 `currentTheme` 由 `useTheme().theme` 驱动（antd 系在 App.vue 的 ConfigProvider 切换 algorithm，antdv-next-mobile 通过 ConfigProvider 切换 algorithm，vant 站点用 CSS 变量）。

## 移动端布局细节（antdv-next-mobile）

- **TabBar 数据来源**：`router.getRoutes()` 过滤（必须有 `meta.title`；跳过 `hideInMenu`、`layout: false`、含 `:` 的动态路由、根重定向、`/login`），按 `meta.order`（默认 999）升序，`meta.icon` 映射 `Footer.vue` 内的 `iconMap`（新增图标需同步补充映射；未匹配回退 `default`）；
- **高亮与跳转**：当前激活项按「路径完全相等 → 路径前缀」匹配，点击 `router.push(item.key)`；
- **Header 标题**：默认取 `route.meta.title`，可用 `<Header title="自定义" />` 覆盖；`:show-back="false"` 隐藏返回入口；返回无历史记录时回首页；
- **设计稿适配**：组件按 375 稿绘制，需要等比缩放时给 `:root` 设置 `--am-unit`（如 `calc(100vw / 375)`），不要给组件库单独配 PostCSS px 转换。

## 典型用法

```vue
<!-- 替换 Header 内容（保留外层布局结构） -->
<template #header>
  <MyHeader />
</template>

<!-- antd 侧边栏替换并感知折叠态 -->
<template #sider="{ collapsed }">
  <MySider :collapsed="collapsed" />
</template>

<!-- 移动端替换底部标签栏 -->
<template #footer>
  <MyTabBar />
</template>
```

## 扩展点

- **Breadcrumb**：antd Header 内 `hideBreadcrumb` prop（由 `meta.layout.breadcrumb` 驱动）控制显隐；路径数据来自 `vue-router` matched 记录；
- **退出登录**：antd Header 用户菜单内置（装 pinia 时走 `useUserStore().logout()`，未装时降级 `router.replace('/login')`）；
- **移动端语言切换**：LocaleSwitcher 用 `am-action-sheet` 展示可用语言（来自 `@/i18n` 的 `LocaleProvider`），`cancelText` 为 `null` 时无取消按钮。
