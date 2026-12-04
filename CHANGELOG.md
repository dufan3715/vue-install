# Changelog

## [0.4.0] - 2026-12-03

### Added

- 模板条件标记体系：`#<token>:if/elseif/else/end/unless`、`and` 复合条件与旧 `#feature:` 兼容。
- 生成项目首次安装自动格式化：复用 Husky + lint-staged，成功后移除一次性脚本与标记。
- 单应用与 Monorepo 发布/CI 配置：CI、tag 发布、npm 包内容校验。
- LICENSE、RELEASE、CONTRIBUTING 与新版 CHANGELOG。

### Fixed

- F1：未安装 Pinia 时 Header 构建失败。
- F2：独立安装 i18n 到 antdv-next 时注入错误 locale 包。
- F3：生成项目首次 lint / format / stylelint 失败。
- F4：Element Plus 无 Layout 却登记 `ui-layout`。
- F5：先 Pinia 后 Axios 时用户 API fallback 不恢复。
- F7：Monorepo 根缺少 pnpm `allowBuilds`。
- F8：`VITE_SERVICE_URL` 类型误写为 `number`。
- F9：theme 集成留下未使用的 `useTheme` import。
- F10：antdv-next adapter 全文替换 `ItemType` / `#overlay` 的风险。
- F11：`getPackageVersion` 查询失败时把 fallback 永久写入缓存。
- F12：`workspace:*` 等协议被版本更新逻辑误处理。
- F14：Windows 下 npm/npx `.cmd` 与 semver `^` 参数兼容。
- F15：`appendSkillIndex` 追加到错误表格、Monorepo 路径错误。
- F16：featureManifest 版本与文件清单过期。
- F17：Axios SKILL 与实现不一致，补齐 `msg`、`BusinessError`、`error.code`。

### Changed

- 生成项目依赖默认版本同步到当前兼容范围。
- Monorepo 与单应用脚本、AGENTS skills 路径、allowBuilds 配置统一。
- 发布元数据修正：repository/homepage、`publishConfig`、`packageManager`、Node/pnpm engines。

### 说明

- 0.4.0 采用本地手动发布：不配置 NPM_TOKEN，不自动 publish；Changesets 作为后续可选项。
