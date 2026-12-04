### 主题（Theme）

- 颜色/背景/边框优先使用主题 CSS 变量或设计 token；禁止在组件中硬编码颜色值。
- 使用 `useTheme` 提供的 API 切换主题；不要直接操作 `document.documentElement` 类名。
- 新增组件必须同时验证 light/dark 两种主题；避免仅单主题可见的对比度问题。
- 主题状态不得保存敏感信息；遵循现有存储 key 约定。
