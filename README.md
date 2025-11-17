# create-qin-vue-template

一个用于创建 Vue 3 + TypeScript + Vite 项目的 CLI 工具，支持多种自定义配置选项。

## 功能特性

- 🎯 交互式配置：通过命令行交互选择需要的功能
- 🚀 Vue 3 + TypeScript + Vite：现代化的开发栈
- 🛣️ 可选 Vue Router：支持传统路由和文件系统路由
- 📦 可选 Pinia：状态管理
- 🌐 可选 i18n：国际化支持
- 🎨 可选 Tailwind CSS：原子化 CSS 框架
- 💅 可选 CSS 预处理器：Less 或 Sass
- 🧩 可选 UI 库：Ant Design Vue 或 Element Plus
- 🔧 自动导入：集成 unplugin-auto-import 和 unplugin-vue-components
- 📝 代码规范：ESLint + Prettier + Stylelint + Commitlint

## 使用方法

### 使用 npx（推荐）

```bash
npx create-qin-vue-template my-project
```

### 全局安装

```bash
npm install -g create-qin-vue-template
create-qin-vue-template my-project
```

### 本地开发

```bash
git clone <repository-url>
cd create-qin-vue-template
pnpm install
pnpm link
create-qin-vue-template my-project
```

## 配置选项

运行 CLI 时会询问以下选项：

- **Vue Router**: 是否安装 Vue Router
  - 可选择使用 unplugin-vue-router 实现文件系统路由
- **Pinia**: 是否安装 Pinia 状态管理
- **i18n**: 是否使用国际化
- **Tailwind CSS**: 是否安装 Tailwind CSS
- **CSS 预处理器**: None / Less / Sass
- **UI 库**: None / Ant Design Vue / Element Plus

## 项目结构

创建的项目将包含：

```
my-project/
├── src/
│   ├── components/
│   ├── views/ or pages/ (根据路由选择)
│   ├── stores/ (如果选择 Pinia)
│   ├── i18n/ (如果选择 i18n)
│   ├── main.ts
│   └── style.css
├── public/
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
└── ...
```

## 开发命令

```bash
cd my-project
pnpm install
pnpm dev        # 启动开发服务器
pnpm build      # 构建生产版本
pnpm preview    # 预览生产版本
pnpm lint       # 代码检查
pnpm format     # 代码格式化
```

## 许可证

MIT
