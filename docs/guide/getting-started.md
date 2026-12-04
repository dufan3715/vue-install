# 快速开始

## 环境要求

- Node.js `^22.22.2 || ^24.15.0 || >=26.0.0`（推荐 22.23.x LTS 或 24.15+）
- pnpm
- Git（创建时执行 `git init`，首次安装格式化与 Husky 需要）
- 可访问 npm registry（查询版本与安装依赖需要联网）

## 创建项目

```bash
npx @qin-ui/vue-install
```

按提示选择：

1. 项目名称
2. 代码规范：Oxlint + Oxfmt（默认）或 ESLint + Prettier
3. 基础功能：Vue Router / Pinia / Axios / i18n / Theme / JSX
4. 样式方案：Tailwind CSS / Less / Sass
5. UI 组件库
6. 是否集成 Pro 高级组件

## 安装与提交

```bash
cd <project-name>
pnpm install
```

> 首次 `pnpm install` 会通过 `prepare` 执行一次格式化（复用 lint-staged），完成后移除一次性脚本与 `.vue-install/format-pending`。
> 该步骤依赖 Git 仓库，请保留创建时生成的 `.git`；若使用 `--ignore-scripts` 安装，请手动执行 `pnpm format:fix`。

创建阶段只执行 `git init`，不会自动提交。安装依赖后执行首次提交：

```bash
git add -A
git commit -m "chore: initialize project"
```

此时 `.husky/pre-commit` 会正常执行 `lint-staged`，自动完成 Stylelint 属性排序、格式化与 lint。

## 启动

```bash
pnpm dev
```

## 常用命令

| 命令              | 说明                                              |
| ----------------- | ------------------------------------------------- |
| `pnpm dev`        | 启动开发服务器                                    |
| `pnpm build`      | 类型检查 + 构建                                   |
| `pnpm lint`       | 代码检查                                          |
| `pnpm lint:style` | Stylelint 检查                                    |
| `pnpm format`     | 格式检查（oxfmt / prettier）                      |
| `pnpm format:fix` | 格式化写入                                        |
| `pnpm sync:types` | 生成自动导入 / 路由类型（build、lint 已自动执行） |

## 生成结构

```text
src/
├── api/            # 全局通用接口
├── components/     # 通用组件与 Layout
├── hooks/          # composables
├── router/         # 路由与守卫
├── stores/         # Pinia
├── i18n/           # 国际化（可选）
├── theme/          # 主题（可选）
├── utils/request/  # Axios 封装与 API.d.ts
├── views/          # 页面（camelCase）
└── scripts/        # sync-dts.mjs（构建/检查前生成类型）
```

项目同时生成 `AGENTS.md`，约定命名、注释、接口分层与提交规范。

## 下一步

- [功能说明](./features.md)：UI 库、Pro、Monorepo 与 Axios
- [常见问题](./faq.md)：首次安装、提交与 `init-ai`
