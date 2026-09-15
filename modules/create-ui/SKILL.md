---
name: ui-layout
description: 本项目 Layout 布局组件（src/components/Layout）速查：插槽清单、meta.layout 布局控制、antd 与 vant 两套实现的差异、Header 内 theme/i18n 集成位。涉及调整页面布局结构、Header/Sider/Footer 定制、面包屑与主题切换组件位置时查阅。
---

# Layout 布局组件（src/components/Layout）

按 UI 库提供两套实现（antd 系含 Sider，vant 为移动端 header/footer 结构）。组件包裹 App.vue 的 router-view，页面通过路由 meta 控制显示。

## 插槽

| 插槽 | antd 系 | vant | 说明 |
|---|---|---|---|
| default | ✅ | ✅ | 页面内容（router-view） |
| `header` | ✅（含 Breadcrumb + 用户菜单） | ✅（占位实现） | 顶部区域整体替换 |
| `footer` | ✅ | ✅ | 底部区域整体替换 |
| `sider` | ✅（`v-bind:collapsed` 透出折叠态） | —（无侧边栏） | 侧边栏整体替换 |

antd 系 Header 内含两处脚手架集成占位符（安装 theme/i18n 后自动替换为 ThemeSwitcher / LocaleSwitcher 组件）。

## 路由 meta 布局控制

页面用 `definePage` 的 `meta.layout` 控制显示（详见 vue-router skill）：

| 写法 | 行为 |
|---|---|
| 不设置 | 完整布局 |
| `layout: false` | 整个布局隐藏（登录页/错误页形态） |
| `layout: { header: false }` | 隐藏指定区块（antd：header/sider/breadcrumb/footer；vant：header/footer） |

## 行为契约

- **antd 系**：`a-config-provider` 提升到最外层（`layout: false` 页面同样享受主题切换）；Sider 折叠态 `collapsed` 内部管理并通过插槽透出；Sider 菜单由路由表生成（`title` 必有才进菜单，`order` 排序，`hideInMenu` / `layout: false` 剔除）；
- **vant**：content 高度 = `100dvh - header/footer 实测高度`（ResizeObserver 实时跟踪；被 meta 隐藏的区块按 0 计）；header/footer 渲染等待 `router.isReady()` 后进行；
- **主题联动**：安装 theme 后 `currentTheme` 由 `useTheme().theme` 驱动（antd 系切换 algorithm，vant 站点用 CSS 变量）。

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
```

## 扩展点

- **Breadcrumb**：antd Header 内 `hideBreadcrumb` prop（由 `meta.layout.breadcrumb` 驱动）控制显隐；路径数据来自 `vue-router` matched 记录；
- **退出登录**：antd Header 用户菜单内置（装 pinia 时走 `useUserStore().logout()`，未装时降级 `router.replace('/login')`）。
