# Monorepo Project

基于 pnpm workspace 的 Monorepo 项目模板。

## 项目结构

```
.
├── apps/
│   ├── web/          # Web 应用
│   └── h5/           # H5 应用
├── shared/           # 共享代码（工具函数、组件、hooks）
├── package.json      # 根 package.json
├── pnpm-workspace.yaml
└── ...配置文件
```

## 开始使用

### 安装依赖

```bash
pnpm install
```

### 开发

```bash
# 开发 web 应用
cd apps/web
pnpm dev

# 开发 h5 应用
cd apps/h5
pnpm dev
```

### 构建

```bash
# 构建 web 应用
cd apps/web
pnpm build

# 构建 h5 应用
cd apps/h5
pnpm build
```

## 配置说明

### ESLint

- 根目录配置：`eslint.config.js`
- 子项目通过 `extends` 继承根配置
- 子项目可以在 `apps/*/eslint.config.ts` 中添加项目特定规则

### Prettier

- 根目录统一配置：`prettier.config.js`
- 所有子项目共享同一配置

### Stylelint

- 根目录统一配置：`stylelint.config.js`
- 所有子项目共享同一配置

### TypeScript

- 根目录基础配置：`tsconfig.base.json`
- 根目录配置：`tsconfig.json`（使用 references）
- 子项目通过 `extends` 继承 `tsconfig.base.json`
- 子项目可以配置项目特定的 paths、include、exclude

### Husky & Lint-staged

- 根目录统一配置
- 检查整个 monorepo（apps/_ 和 shared/_）
- pre-commit：执行 lint-staged
- commit-msg：执行 commitlint

## 共享代码

在 `shared/` 目录下放置公共代码：

- `shared/utils/` - 工具函数
- `shared/components/` - 公共组件
- `shared/hooks/` - 公共 hooks

在子项目中引用：

```typescript
import { someUtil } from '@monorepo/shared/utils'
import { SomeComponent } from '@monorepo/shared/components'
import { useSomeHook } from '@monorepo/shared/hooks'
```

## 注意事项

1. 所有依赖统一在根目录管理（devDependencies）
2. 子项目的 package.json 中通过 `workspace:*` 引用 shared
3. 确保 husky hooks 文件有可执行权限
4. 提交代码前会自动执行 lint-staged 检查
