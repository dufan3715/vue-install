# @qin-ui/vue-install

一个多功能的 Vue 开发工具集，提供创建各种 Vue 相关项目和组件的命令行工具。

## 功能特性

- 🌟 交互式界面：友好的命令行交互体验
- 🐉 创建 Vue 应用：完整的 Vue 3 + TypeScript + Vite 项目模板
- 🏗️ 创建 Monorepo 项目：基于 pnpm workspace 的多仓库管理
- 🧱 创建组件：在现有项目中快速创建 Vue 组件
- 🛠️ 创建工具函数：在项目中添加实用工具函数
- 🪝 创建 Vue Hook：在项目中添加自定义 Vue 组合式 API
- 📄 创建示例页面：在项目中添加示例展示页面
- 📝 统一的代码规范：ESLint + Prettier + Stylelint + Commitlint

## 安装方法

### 使用 npx（推荐）

```bash
npx @qin-ui/vue-install
```

### 使用 pnpm

```bash
pnpm create @qin-ui/vue-install
```

### 全局安装

```bash
npm install -g @qin-ui/vue-install
vue-install
```

### 本地开发

```bash
git clone <repository-url>
cd frontend-template
pnpm install
pnpm link
vue-install
```

## 使用方法

运行工具后，您可以选择以下功能：

### 🐉 创建 Vue 应用

创建一个功能完整的 Vue 3 + TypeScript + Vite 项目，支持多种自定义配置：

- Vue Router（支持传统路由和文件系统路由）
- Pinia 状态管理
- 多语言支持 (i18n)
- UI 库 (Ant Design Vue 或 Element Plus)
- CSS 框架 (Tailwind CSS)
- CSS 预处理器 (Less 或 Sass)
- 自动导入配置
- 完整的开发工具链

### 🏗️ 创建 Monorepo 项目

基于 pnpm workspace 创建多仓库项目结构：

- 工作空间管理
- 共享依赖
- 统一的构建流程

### 🧱 创建组件

在当前项目中创建 Vue 组件模板：

- 基于 TypeScript
- 包含样式文件
- 自动添加导出

### 🛠️ 创建工具函数

在项目中添加工具函数：

- TypeScript 支持
- 包含单元测试模板
- 自动添加到 utils 目录

### 🪝 创建 Vue Hook

创建自定义 Vue 组合式 API：

- TypeScript 支持
- 包含使用示例
- 遵循组合式 API 最佳实践

### 📄 创建示例页面

在项目中添加示例页面：

- 完整页面模板
- 路由配置示例
- 样式适配

## 配置选项

创建 Vue 应用时，可选择以下配置：

- **Vue Router**: 是否安装 Vue Router
  - 可选择 unplugin-vue-router 实现文件系统路由
- **Pinia**: 是否启用 Pinia 状态管理
- **i18n**: 是否使用国际化支持
- **Tailwind CSS**: 是否安装原子化 CSS 框架
- **CSS 预处理器**: None / Less / Sass
- **UI 库**: None / Ant Design Vue / Element Plus

## 生成项目结构

创建的 Vue 应用项目结构：

```
my-project/
├── src/
│   ├── components/        # 组件目录
│   ├── views/            # 页面目录（传统路由）
│   │   ├── home/         # 主页
│   │   ├── about/        # 关于页
│   │   ├── login/        # 登录页
│   │   └── 404/          # 404页面
│   ├── stores/           # 状态管理（可选）
│   ├── i18n/             # 国际化（可选）
│   │   ├── locales/      # 语言文件
│   │   │   ├── en.ts
│   │   │   ├── zh-CN.ts
│   │   │   └── zh-TW.ts
│   │   └── index.ts
│   ├── router/           # 路由配置（可选）
│   ├── layout/           # 布局组件（可选）
│   ├── assets/           # 静态资源
│   ├── main.ts           # 应用入口
│   └── App.vue           # 根组件
├── public/               # 公共资源
├── index.html            # HTML 模板
├── package.json
├── vite.config.ts        # Vite 配置
├── tsconfig.json         # TypeScript 配置
├── eslint.config.ts      # ESLint 配置（主项目）
├── stylelint.config.js   # Stylelint 配置
└── prettier.config.js    # Prettier 配置
```

## 开发指南

```bash
cd my-project
pnpm install          # 安装依赖
pnpm dev              # 启动开发服务器
pnpm build            # 构建生产版本
pnpm preview          # 预览生产版本
pnpm lint             # 代码检查
pnpm lint:style       # 样式检查
pnpm format           # 代码格式化
pnpm type-check       # 类型检查
```

## 许可证

MIT
