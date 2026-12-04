# 贡献指南

## 环境

- Node.js >= 22.22.2
- pnpm >= 11

```bash
pnpm install
```

## 本地验证

提交前至少执行：

```bash
pnpm lint:check
pnpm format:check
pnpm test
```

涉及生成器行为时，再执行完整构建：

```bash
pnpm test:e2e
pnpm test:e2e:monorepo
```

`pnpm test:e2e` 会安装依赖并构建 10 个典型组合，`pnpm test:e2e:monorepo` 会构建 mono1/mono3；
两者都需要网络和 pnpm store，耗时数分钟。

## 提交规范

项目使用 Commitlint + Husky：

```text
feat(scope): 描述
fix(scope): 描述
docs: 描述
chore: 描述
```

预提交钩子会运行 lint-staged。

## 发布

发布流程见 [RELEASE.md](./RELEASE.md)。
