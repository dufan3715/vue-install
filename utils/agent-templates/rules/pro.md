### Pro 高级组件（`@qin-ui/*-pro`）

- ProForm / ProTable 使用 Schema 配置驱动；字段与列配置必须带类型，禁止 `any`。
- 全局默认值统一在 `ProComponentProvider` 配置，不在每个页面重复设置。
- 修改相关代码前先读 `.agents/skills/<pkg>/SKILL.md`；如未生成，安装依赖后执行对应包自带的 `init-ai` 子命令（如 `pnpm exec @qin-ui/antdv-next-pro init-ai`）。
