# 常见问题

## 为什么项目里有 `minimumReleaseAgeExclude`？

不是 `vue-install` 写入的，而是 **pnpm 11 首次安装时自动追加**。

pnpm 11 默认对发布不足 24 小时的版本做冷却。脚手架查询到的最新依赖如果刚发布，pnpm 会把它写入 `pnpm-workspace.yaml` 的 `minimumReleaseAgeExclude` 后继续安装。

这是供应链安全特性，建议一并提交。若不需要，可设置：

```yaml
minimumReleaseAge: 0
```

但不推荐关闭。

## 为什么没有自动初始提交？

初始提交发生在依赖安装前，此时 husky 无法执行。因此创建阶段只 `git init`，安装依赖后由使用方提交：

```bash
pnpm install
git add -A
git commit -m "chore: initialize project"
```

## 首次提交时 CSS 属性顺序不对？

说明提交发生在 `pnpm install` 之前，或使用了 `--no-verify`。请安装依赖后重新提交，`.husky/pre-commit` 会通过 Stylelint 修正属性顺序。

## `init-ai` 失败怎么办？

自动执行失败不会影响项目创建。安装依赖后手动执行：

```bash
pnpm exec @qin-ui/antdv-next-pro init-ai
```

或：

```bash
npx --yes @qin-ui/antdv-next-pro@<version> init-ai
```

Monorepo 默认在根目录执行，合并到根 `AGENTS.md`。

## 为什么使用 `import.meta.dirname`？

Vite 8 原生配置加载器不再支持 `__dirname`，模板已统一改为 `import.meta.dirname`。

## Node 版本要求

```text
^22.22.2 || ^24.15.0 || >=26.0.0
```

Stylelint 18 与 Oxlint TS 配置加载依赖该版本范围；Node 23.x、24.0–24.14 不受支持。

## 低版本浏览器为什么白屏？

生成项目在 `index.html` 的模块脚本之前内置了纯 ES5 版本提示：

- 默认基线：Chrome 111+ / Edge 111+ / Firefox 114+ / Safari 16.4+
- 选择 Tailwind CSS 4 后：Firefox 要求提升到 128+

低于对应基线时显示朴素提示，而不是只留下白屏。

该提示不会 polyfill 旧浏览器；如需实际支持更低版本，需要单独调整 Vite `build.target` 并补充 polyfill。
