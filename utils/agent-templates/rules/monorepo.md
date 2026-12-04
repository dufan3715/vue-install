### Monorepo 约束

- `apps/*` 之间禁止互相 import；跨应用复用代码必须下沉到 `shared/`。
- `shared/` 不得依赖任何具体 app、路由或 UI 库；只放与框架无关的工具、类型与常量。
- 修改共享代码需评估所有 app 影响，并分别执行受影响 app 的 `pnpm -F <app> build`。
- 根命令统一在仓库根执行：`pnpm -w lint`、`pnpm -w format`；子应用命令使用 `pnpm -F <app> <script>`。
- 各子应用的 UI 库、路由与状态互不共享；跨 app 行为差异必须在代码与文档中显式说明。
