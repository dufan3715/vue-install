# @qin-ui/vue-install

一个多功能的 Vue 开发工具集，提供创建各种 Vue 相关项目和组件的命令行工具。

> 在线文档：https://dufan3715.github.io/vue-install/

## 功能特性

- 🌟 交互式界面：友好的命令行交互体验
- 🐉 创建 Vue 应用：完整的 Vue 3 + TypeScript + Vite 项目模板
- 🏗️ 创建 Monorepo 项目：基于 pnpm workspace 的多仓库管理
- 🧱 创建组件：在现有项目中快速创建 Vue 组件（如 MaskText 脱敏组件）
- 🪝 创建 Vue Hook：在项目中添加自定义 Vue 组合式 API（如 useDict 字典 Hook）
- ⚙️ 功能模块：在现有项目中独立安装 Router / Pinia / Axios / i18n / Theme 等
- 📝 统一的代码规范：默认 Oxlint + Oxfmt（极速），可选 ESLint + Prettier，均含 Stylelint + Commitlint

## 安装方法

### 环境要求

- **Node.js `^22.22.2 || ^24.15.0 || >=26.0.0`**（推荐 22.23.x LTS 或 24.15+）：默认的 Oxlint + Oxfmt 方案通过 Node 原生 TS 支持加载 `oxlint.config.ts`，
  且 Stylelint 18 在两种 linter 方案下都会安装，因此 Node 23.x、24.0–24.14 不受支持；切换 ESLint + Prettier 也不能规避。
- 包管理器：pnpm（推荐）

> 说明：pnpm 11 首次安装可能自动向项目的 `pnpm-workspace.yaml` 追加 `minimumReleaseAgeExclude`
> （依赖最小发布年龄的供应链安全特性），属于预期行为，提交时一并带上即可。

### 使用 npx（推荐）

```bash
npx @qin-ui/vue-install
```

### 使用 pnpm

```bash
pnpm dlx @qin-ui/vue-install
```

### 全局安装

```bash
npm install -g @qin-ui/vue-install
vue-install
```

### 本地开发

```bash
git clone https://github.com/dufan3715/vue-install.git
cd vue-install
pnpm install
pnpm link --global
vue-install
```

## 使用方法

运行工具后，您可以选择以下功能：

### 🐉 创建 Vue 应用

创建一个功能完整的 Vue 3 + TypeScript + Vite 项目，支持多种自定义配置：

- Vue Router（基于 unplugin-vue-router 的文件系统自动路由）
- Pinia 状态管理
- Axios 请求封装（并发队列调度、自动取消、401 统一处理）
- 多语言支持 (i18n)
- 主题切换 (Theme) - 支持 light / dark / system（跟随系统）
- JSX / TSX 语法支持
- UI 库（Antdv Next / Antdv Next Mobile / Ant Design Vue / Element Plus / Vant，单选；默认推荐 Antdv Next 系）
- CSS 框架 (Tailwind CSS v4)
- CSS 预处理器 (Less 或 Sass，二选一)
- 自动导入配置
- 完整的开发工具链

### ⚙️ 添加功能模块

在现有 Vue 项目中添加功能模块，支持按需集成：

- 🧭 Vue Router - 路由管理（基于 unplugin-vue-router 的文件系统路由）
- 🍍 Pinia - 状态管理
- 🌐 Axios - HTTP 请求封装
- 🌐 vue-i18n - 国际化支持
- 🎨 Theme - 主题切换功能
- ⚛️ JSX - JSX / TSX 语法支持
- 🎨 Tailwind CSS - 原子化 CSS 框架
- 📝 Less - CSS 预处理器
- 💅 Sass/SCSS - CSS 预处理器

### 🏗️ 创建 Monorepo 项目

基于 pnpm workspace 创建多仓库项目结构（apps/pc + apps/h5 + shared）：

- 工作空间管理
- 共享代码包（包名随项目名，如 `@my-monorepo/shared`）
- 统一的构建流程与代码规范
- 每个子应用独立选择 UI 库

### 🧱 创建组件

在当前项目中创建 Vue 组件模板（如 MaskText 文本脱敏组件）。

### 🪝 创建 Vue Hook

创建自定义 Vue 组合式 API（如 useDict 数据字典 Hook，含 getOption/getLabel 辅助方法）。

## 配置选项

### 创建 Vue 应用时的配置

- **代码规范**: Oxlint + Oxfmt（默认，极速）或 ESLint + Prettier（稳定版）
- **基础功能**（多选）: Vue Router / Pinia / Axios / i18n / Theme / JSX
- **样式工具**（多选）:
  - Tailwind CSS: 自动配置 Tailwind CSS v4 与暗黑模式（class 模式）
  - Less / Sass: 二选一（两者的 stylelint 预设互相冲突，向导中已互斥）
  - 与 Tailwind CSS 同时使用时，自动处理 stylelint 规则冲突
- **UI 组件库**（单选）:
  - Ant Design Vue: 含 Layout（侧边栏+头部+面包屑）、ThemeSwitcher、LocaleSwitcher 组件
  - Antdv Next: 复用 Ant Design Vue 的组件模板（包引用自动改写为 antdv-next）
  - Antdv Next Mobile: 含移动端 Layout（NavBar+TabBar）、ThemeSwitcher、LocaleSwitcher 组件，自动配置移动端 viewport 与全局组件类型
  - Vant: 含移动端 Layout 布局（`van-nav-bar` 标题/返回 + `van-tabbar` 按路由生成底部导航）
  - Element Plus: 仅安装库与按需引入配置（暂无布局/切换器组件模板）
- **Pro 高级组件**（默认集成，可关闭）: 按所选 UI 库自动安装 `@qin-ui/*-pro`，提供 Schema 驱动的 ProForm / ProTable
  - 自动在 `App.vue` 根部包裹 `ProComponentProvider`；创建完成后自动执行精确版本的包自带 `init-ai` 生成 Pro AI 文档
  - 也可在项目内通过「功能模块独立安装 → Pro 高级组件」补装
- **Axios**: 安装后自动注入并发队列、请求取消、401 跳转与 UI 错误提示集成

### 功能模块独立安装

在现有项目中，可以独立安装功能模块：

```bash
# 运行 vue-install（无参数）
vue-install

# 在交互式菜单中选择 "功能模块" 分类
# 然后选择要添加的功能：
# - 🧭 Vue Router - 路由管理
# - 🍍 Pinia - 状态管理
# - 🌐 Axios - HTTP 请求封装
# - 🌐 国际化 (i18n) - 多语言支持
# - 🎨 主题切换 (Theme) - 主题切换功能
# - ⚛️ JSX 支持
# - 🎨 Tailwind CSS - 原子化 CSS 框架
# - 📝 Less 预处理器 - CSS 预处理器
# - 💅 Sass/SCSS 预处理器 - CSS 预处理器
```

> 在 Monorepo 根目录运行时，工具会检测 workspace 并提示选择具体子应用。

## 生成项目结构

创建的 Vue 应用项目结构（以勾选全部功能为例）：

```
my-project/
├── src/
│   ├── api/                 # 全局通用接口（页面接口放 views/<camelCase>/api/）
│   ├── components/          # 组件目录
│   │   ├── Layout/          # 布局组件（选择 UI 库后安装）
│   │   ├── ThemeSwitcher/   # 主题切换器（Ant Design Vue / Antdv Next / Antdv Next Mobile）
│   │   └── LocaleSwitcher/  # 语言切换器（Ant Design Vue / Antdv Next / Antdv Next Mobile）
│   ├── views/               # 页面目录（文件系统自动路由，页面接口在 api/index.ts）
│   │   ├── home/            # 主页
│   │   ├── about/           # 关于页
│   │   ├── login/           # 登录页
│   │   └── error/           # 403 / 404 错误页
│   ├── stores/              # 状态管理（可选）
│   ├── i18n/                # 国际化（可选）
│   │   └── locales/         # 语言包目录（zh-CN / zh-TW / en-US）
│   ├── theme/               # 主题切换（可选）
│   ├── router/              # 路由配置（可选）
│   ├── utils/               # 工具（authToken、request 等）
│   ├── assets/              # 静态资源
│   ├── main.ts              # 应用入口
│   └── App.vue              # 根组件
├── public/                  # 公共资源
├── index.html               # HTML 模板
├── package.json
├── vite.config.ts           # Vite 配置
├── tsconfig.json            # TypeScript 配置
├── oxlint.config.ts         # Oxlint 配置（默认方案）
├── .oxfmtrc.json            # Oxfmt 配置（默认方案）
├── stylelint.config.js      # Stylelint 配置
└── .env / .env.development  # 环境变量
```

> 选择 ESLint 方案时，配置文件为 `eslint.config.ts` + `prettier.config.js`。

## 开发指南

### 创建新项目

```bash
# 使用 npx 创建项目
npx @qin-ui/vue-install

# 选择 "创建 Vue 应用"
# 按提示选择需要的功能模块
```

### 在现有项目中添加功能

```bash
# 在项目根目录运行（无参数）
vue-install

# 在交互式菜单中选择 "功能模块" 分类
# 然后选择要添加的功能模块
# 工具会自动检测项目类型并安装相应的功能
```

### 项目开发命令

```bash
cd my-project
pnpm install          # 安装依赖
pnpm dev              # 启动开发服务器
pnpm build            # 构建生产版本（含 vue-tsc 类型检查）
pnpm preview          # 预览生产版本
pnpm lint             # 代码检查（oxlint 或 eslint）
pnpm lint:style       # 样式检查（stylelint）
pnpm format           # 代码格式化检查（oxfmt --check 或 prettier --check）
pnpm format:fix       # 代码格式化写入
```

### 验证脚本

脚手架自身的验收脚本（均从仓库根目录执行，产物写入 `.e2e-out/`）：

```bash
node scripts/e2e-antdv-next-mobile.mjs   # Antdv Next Mobile 集成全链路（离线）
node scripts/test-preflight.mjs          # 功能清单、前置校验与二次确认
node scripts/e2e-template-cases.mjs      # 模板推演用例（含简写属性改写、i18n 索引安全）
node scripts/e2e-stage5.mjs              # 组件依赖拦截与移动端视口
node scripts/e2e-idempotency.mjs         # 重复安装幂等性与 linter 探测
node scripts/e2e-pro-components.mjs      # Pro 高级组件：5 个 UI 库映射、Provider 包裹、幂等与报错
node scripts/e2e-agents-md.mjs           # AGENTS.md 规范：章节、条件模块、Monorepo 边界与占位符检查
node scripts/e2e-axios-blob.mjs          # Axios Blob 下载错误识别（HTTP 200 + JSON 错误对象）
node scripts/e2e-monorepo.mjs            # monorepo 生成（E2E_BUILD=1 追加依赖安装与构建）
node scripts/e2e-build.mjs               # 典型组合真实构建（需网络 + pnpm，可加 --keep 保留产物）
```

> `e2e-build.mjs` 会对典型组合执行 `pnpm install` + `pnpm build`（`vue-tsc` 类型检查 + `vite build`），
> 是「生成项目可构建」的最终验收依据；可用 `node scripts/e2e-build.mjs b-mobile` 只跑单个组合。
> 生成产物统一落在 `.e2e-out/`（已加入 `.gitignore`），pnpm store 默认写入系统临时目录，不会污染仓库。

## 文档策略

- 生成的项目/功能**不再附带功能级 README**；根 README 仅保留开发命令与文档入口
- 功能用法、行为边界与 API 说明收敛到生成代码的 **JSDoc**（IDE 悬停即可查看）
- AI 协作文档保留 `AGENTS.md` 与按需的 `.agents/skills/*`；Pro 组件由包自带 `init-ai` 合并

## 功能特性说明

### UI 组件库

各 UI 库的官方文档与源码仓库：

| UI 库             | 官方文档                        | 源码仓库                                        |
| ----------------- | ------------------------------- | ----------------------------------------------- |
| Antdv Next        | https://antdv-next.cn/          | https://github.com/antdv-next/antdv-next        |
| Antdv Next Mobile | https://m.antdv-next.cn/        | https://github.com/antdv-next/antdv-next-mobile |
| Ant Design Vue    | https://antdv.com/              | https://github.com/vueComponent/ant-design-vue  |
| Element Plus      | https://element-plus.org/       | https://github.com/element-plus/element-plus    |
| Vant              | https://vant-ui.github.io/vant/ | https://github.com/youzan/vant                  |

> **Antdv Next** 复用 Ant Design Vue 的 Layout / Breadcrumb / 切换器组件模板，安装时自动改写成 `antdv-next` 包引用；独立安装组件同样支持。
> **Antdv Next / Antdv Next Mobile** 为当前默认推荐选项，CLI 中排在 UI 库列表最前。

### Pro 高级组件（@qin-ui/\*-pro）

脚手架会在创建项目时询问是否安装 Pro 高级组件（默认集成，CLI 提示中会显示具体包名），
并按已选的基础 UI 库自动匹配：

| 基础 UI 库        | Pro 包                          | 组件                                      |
| ----------------- | ------------------------------- | ----------------------------------------- |
| Antdv Next        | `@qin-ui/antdv-next-pro`        | ProForm / ProTable / ProComponentProvider |
| Antdv Next Mobile | `@qin-ui/antdv-next-mobile-pro` | ProForm / ProComponentProvider            |
| Ant Design Vue    | `@qin-ui/antd-vue-pro`          | ProForm / ProTable / ProComponentProvider |
| Element Plus      | `@qin-ui/element-plus-pro`      | ProForm / ProTable / ProComponentProvider |
| Vant              | `@qin-ui/vant-pro`              | ProForm / ProComponentProvider            |

集成内容：

- 写入对应 `@qin-ui/*-pro` 依赖（查询 npm latest 版本）
- 在 `src/App.vue` 根部包裹 `ProComponentProvider`，用于全局默认属性与文案覆盖
- 创建完成后自动执行一次精确版本的 `npx --yes @qin-ui/<lib>-pro@<version> init-ai`：
  合并 AGENTS.md 区块、生成 `.agents/skills/<pkg>/SKILL.md` 与 `references/`
- 自动执行失败时只告警，不阻塞项目创建，并输出可手动执行的命令
- 已创建项目可通过「功能模块独立安装 → 🧩 Pro 高级组件」补装（自动检测已安装 UI 库；补装不自动执行 init-ai）
- Monorepo 在各子应用安装 Pro 后，从根目录按包去重自动执行 init-ai，合并到根 AGENTS.md

> Pro 组件无独立 CSS，样式完全复用基础 UI 库；官方推荐按需引入：
> `import { ProForm, useForm } from '@qin-ui/<lib>-pro'`。

### AGENTS.md 项目规范

每个由 vue-install 创建的项目（含无任何可选功能的基础项目与 monorepo）都会生成根目录
`AGENTS.md`，作为 AI 编码工具与人类协作者的统一行为规范。内容包含：

| 章节                   | 约束内容                                                                           |
| ---------------------- | ---------------------------------------------------------------------------------- |
| 强制规则               | Composition API、严格类型、禁止 `any`/`console.log`/死代码、命名与复用底线         |
| 项目结构与职责         | 目录树、各层职责、依赖方向、Monorepo `apps/*` 与 `shared/*` 边界                   |
| 技术栈与工程约束       | 框架、Node/pnpm、代码规范、UI 库、样式方案、已集成能力                             |
| 代码实现规范           | 组件、TypeScript、函数与逻辑、响应式与副作用清理                                   |
| 命名规范               | 文件、组件、composable、store、常量、布尔值、事件、CSS、i18n key 等                |
| 逻辑拆分与复用         | 分层、依赖方向、拆分阈值、共享类型、跨应用复用规则                                 |
| 注释与文档规范         | JSDoc、文件头、行内注释、TODO 格式与禁止项                                         |
| 条件模块规范           | 路由 / Pinia / Axios / i18n / 主题 / UI 库 / 样式工具 / Pro 组件（按实际安装生成） |
| 样式与可访问性         | scoped、设计 token、`:deep()`、键盘操作、触控目标                                  |
| 性能、安全、质量门禁   | 懒加载、清理订阅、XSS/密钥、lint/format/build 与浏览器验证                         |
| Git 与 AI 协作         | Conventional Commits、最小 diff、文档同步、完成说明                                |
| 自查清单 + skills 索引 | 提交前逐项核对；功能模块 API 文档按需查阅                                          |

Monorepo 会额外注入应用边界、根命令与子应用 UI 归属；自动或手动执行 `@qin-ui/*-pro` 的
`init-ai` 后，其内容会以标记区块合并到 AGENTS.md，不会覆盖本项目规范。

**Antdv Next Mobile**（包名 `@antdv-next/mobile`）集成说明：

- 自动安装 `@antdv-next/mobile` 与 `@antdv-next/icons`，并通过包内置的 `AntdvNextMobileResolver` 完成 `am-*` 组件按需引入（样式随组件自动加载，无需手动引入 CSS）
- 自动配置移动端 viewport（`viewport-fit=cover`，不禁止缩放）与 `ontouchstart` 属性；`main.css` 中 `100vh` 统一改为 `100dvh`
- 向 `tsconfig.app.json` 的 `types` 注入 `@antdv-next/mobile/global`，获得模板内 `am-*` 组件的类型提示
- 安装 Layout 时提供基于 `am-nav-bar` / `am-tab-bar` 的移动端布局（TabBar 由路由 `meta.title` / `meta.order` / `meta.icon` 生成），并自动接入 ThemeSwitcher（明暗切换按钮）与 LocaleSwitcher（`am-action-sheet` 语言选择）
- 安装 i18n 时自动把当前语言同步到 Layout 的 `am-config-provider :locale`，组件内置文案随语言切换；`zh-TW` 无独立语言包时回退简体中文
- 组件按 375 设计稿绘制，需要等比缩放时给 `:root` 设置 `--am-unit`（如 `calc(100vw / 375)`），无需 PostCSS 转换

### 主题切换 (Theme)

- 支持 light / dark / system（跟随系统，基于 prefers-color-scheme 实时监听）三种偏好
- 自动持久化用户偏好到 localStorage
- 安装时向 index.html 注入同步主题脚本，避免深色用户刷新闪现亮色（FOUC）
- 安装时向 main.css 注入 `:root` / `:root.dark` 主题 CSS 变量（见 `src/theme/useTheme.ts`）
- 与 Tailwind CSS 集成时使用 `dark` class（Tailwind dark: 前缀兼容）
- Ant Design Vue / Antdv Next / Antdv Next Mobile 项目提供 ThemeSwitcher 组件并自动注入 Layout

### Axios 请求封装

- 最大并发数控制与请求队列调度，排队请求取消时安全 Reject
- 重复/同路由请求自动取消（abortPrevious）
- 响应式全局 Loading（300ms 防抖）
- 统一业务状态码处理与 401 自动取消请求、跳转登录页
- 错误提示按 UI 库自动集成（Ant Design Vue / Antdv Next / Antdv Next Mobile / Element Plus / Vant）
- 生成的 `src/utils/request` 带有 `vue-install:managed` 标记，自行重写封装时移除该标记即可避免脚手架改写

### CSS 预处理器

- **Less**: 自动配置 stylelint-config-standard-less
- **Sass**: 自动配置 stylelint-config-standard-scss
- 与 Tailwind CSS 同时使用时，自动处理 stylelint 规则冲突
  - 当 Tailwind CSS 和 Sass 同时存在时，`at-rule-no-unknown` 设置为 `null`
  - 使用 `scss/at-rule-no-unknown` 规则来处理 Tailwind at-rules

### 代码规范

- **默认方案**: Oxlint + Oxfmt（基于 Rust，极速），配置为 TypeScript 文件，oxlint 原生加载
- **可选方案**: ESLint 10 Flat Config + Prettier（含 jiti 以支持 .ts 配置）
- **Stylelint**: CSS/Less/Sass/Vue 样式检查
- **Commitlint**: Git 提交信息规范
- **Husky + lint-staged**: Git hooks 管理

## 发布

版本、tag 与 npm 发布流程见 [RELEASE.md](./RELEASE.md)；变更记录见 [CHANGELOG.md](./CHANGELOG.md)。

## 许可证

MIT
