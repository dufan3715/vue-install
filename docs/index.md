---
layout: home

hero:
  name: Vue Install
  text: 快速创建 Vue 3 项目
  tagline: 一条命令组合路由、状态、请求、i18n、主题与 <span class="nowrap">UI 组件库</span>。
  image:
    src: /hero.svg
    alt: Vue Install
  actions:
    - theme: brand
      text: 快速开始
      link: /guide/getting-started
    - theme: alt
      text: GitHub
      link: https://github.com/dufan3715/vue-install

features:
  - icon:
      src: /icons/modules.svg
      alt: 按需组合
      wrap: true
    title: 按需组合
    details: 路由、Pinia、Axios、i18n、主题、JSX、Tailwind、Less/Sass 与 Pro 组件均可独立选择。
  - icon:
      src: /icons/ui.svg
      alt: Antdv Next 优先
      wrap: true
    title: Antdv Next 优先
    details: 默认提供 Antdv Next 与 Antdv Next Mobile，同时兼容 Ant Design Vue、Element Plus 与 Vant。
  - icon:
      src: /icons/monorepo.svg
      alt: Monorepo
      wrap: true
    title: Monorepo
    details: 内置 apps/pc + apps/h5 + shared 的 pnpm workspace，按子应用独立选择 UI 库。
  - icon:
      src: /icons/quality.svg
      alt: 工程规范
      wrap: true
    title: 工程规范
    details: 自动生成 AGENTS.md、ESLint/Oxlint、Stylelint、Prettier/Oxfmt 与 Git hooks。
---

## 一秒开始

```bash
npx @qin-ui/vue-install
```

选择项目名称、基础功能与 UI 库，创建完成后：

```bash
cd <project-name>
pnpm install
pnpm dev
```

详细步骤见 [快速开始](/guide/getting-started)。
