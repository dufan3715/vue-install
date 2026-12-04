# 发布指南

本项目采用**手动发布**，与 ProComponents 保持一致：

- 不在 GitHub Actions 配置 `NPM_TOKEN`
- 不自动 publish
- 发布前由本地 npm 登录并完成 2FA
- CI 只做 lint / format / test / pack 校验

## 适用范围

- 包名：`@qin-ui/vue-install`
- 版本来源：仓库根 `package.json`
- 发布产物：`bin/`、`modules/`、`utils/`、`README.md`、`LICENSE`、`CHANGELOG.md`
- Node.js：>=22.22.2
- pnpm：>=11

## 前提：npm 登录

```bash
npm login
npm whoami
```

显示用户名即可。若返回 `E401`，重新登录。

## 发布前检查

确保当前在 `main`，且 `release/v0` 已合并。

```bash
pnpm install --frozen-lockfile
pnpm lint:check
pnpm format:check
pnpm test
pnpm test:e2e
pnpm test:e2e:monorepo
npm pack --dry-run
```

`npm pack --dry-run` 必须确认包含：

- `bin/install.js`
- `modules/create-app/template/.env`
- `modules/create-app/template/.husky/*`
- `modules/create-app/template/.vue-install/format-pending`
- Monorepo 对应模板文件
- `README.md`、`LICENSE`、`CHANGELOG.md`

## 发布步骤

### 1. 确认版本与变更日志

```bash
node -p "require('./package.json').version"
```

版本必须与 `CHANGELOG.md` 中最新条目标题一致。

### 2. 提交版本变更

```bash
git add package.json CHANGELOG.md
git commit -m "chore(release): v0.4.0"
```

### 3. 本地发布

```bash
pnpm publish
```

要求：

- 必须使用 `pnpm publish`，不要用 `npm publish`
- 当前包是 scoped 包，已通过 `publishConfig.access: "public"` 公开
- `prepublishOnly` 会再执行 `pnpm lint:check && pnpm test && pnpm test:e2e && pnpm test:e2e:monorepo`
- 如发布预发布版本，使用 `pnpm publish --tag beta`

### 4. 推送代码与 tag

`pnpm publish` 后手动打 tag，指向包含版本变更的提交：

```bash
git tag v0.4.0
git push origin main --follow-tags
```

> tag 必须指向 `chore(release): v0.4.0` 提交；不要在 publish 前打 tag 后忘记推送。

### 5. 发版后验证

```bash
npm view @qin-ui/vue-install version
git show v0.4.0:package.json | grep '"version"'
git ls-remote --tags origin | grep v0.4.0
```

三条都正确才算发布完成。

## 失败处理

### publish 成功，但 tag 未推送

补推 tag：

```bash
git tag v0.4.0 <release-commit>
git push origin v0.4.0
```

### tag 指错 commit

```bash
git tag -d v0.4.0
git push origin :refs/tags/v0.4.0
git tag v0.4.0 <release-commit>
git push origin v0.4.0
```

### publish 失败

修复后重新执行 `pnpm publish`。同一版本一旦发布成功，不能覆盖，必须升级版本后重新发布。

## 文档发布

`docs` 通过独立 GitHub Pages 工作流部署：

```text
https://dufan3715.github.io/vue-install/
```

文档发布与 npm 发布相互独立。
