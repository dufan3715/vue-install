# {{PROJECT_NAME}}

> 本文件面向 AI 编码工具（Codex / Claude Code / Cursor 等）与人类协作者，定义本项目的结构、实现与协作规范。{{CLI_LINE}}
>
> **执行顺序**：用户明确指令 > 本文件 > {{SKILLS_GLOB}} 专项文档 > 既有代码风格。修改代码前请先阅读本文件与相关 skill；冲突时以更严格、更具体的规定为准。

## 0. 强制规则

- 必须使用 Vue 3 Composition API 与 `<script setup lang="ts">`，禁止 Options API、`mixins`、类组件。
- 必须保持 TypeScript 严格类型：禁止无理由的 `any`；禁止用 `@ts-ignore` / `@ts-expect-error` 掩盖错误。
- 禁止在 `src/` 中提交 `console.log`、调试代码、注释掉的死代码、未使用的导入/变量。
- 命名必须表意：禁止拼音、无意义缩写（`a`、`tmp`、`data1`）与误导性名称；布尔值使用 `is/has/can/should` 前缀。
- 单个函数只做一件事；嵌套不超过 3 层；优先早返回（guard clause）；禁止复杂嵌套三元表达式。
- 实现保持最简：优先使用直接、可读的单一方案；不要为未出现的需求预先增加兼容层、能力探测、抽象或兜底分支。确有必要增加复杂度时，先说明约束原因和影响范围。
- 同一逻辑出现 2 次以上必须抽取为 composable / util / 组件；禁止复制粘贴实现。
- 组件必须声明 `props` / `emits` 类型；禁止隐式 `any` props、未声明事件与滥用 `$attrs`。
- 注释解释「为什么 / 行为边界」，不复述代码；导出的函数、类型、composable 必须写 JSDoc。
- 修改后必须通过 {{LINT_COMMAND}} 与 {{BUILD_COMMAND}}；禁止使用 `--no-verify` 绕过提交钩子。
- 不得擅自新增依赖、修改构建配置或引入新的全局状态；确需变更时先说明理由与影响面。

## 1. 项目结构与职责

{{STRUCTURE}}

{{MONOREPO_RULES}}

### 结构与依赖约束

- 不新增与现有职责重叠的顶层目录；新增目录必须同步更新本文件与 README。
- `views/` 负责页面编排、页面私有组件与页面接口（`views/<camelCase>/api/index.ts`）；可复用 UI 放 `components/`。
- `components/` 不得依赖 `views/`；禁止反向依赖与循环依赖。
- `utils/` 只放无副作用纯函数，不得导入 Vue、Router、Store 或 API 模块。
- `hooks/`（composables）承载有状态逻辑；`src/api/` 只放全局通用接口；`stores/` 只放跨页面共享状态。
- 页面私有组件放在页面目录内；页面/业务接口放 `views/<camelCase>/api/index.ts`；跨页面复用后再提升到 `src/components/` 或 `src/api/`。
- 禁止跨层直接访问：组件不直接请求接口，视图不直接改 store state，工具函数不依赖运行时上下文。

## 2. 技术栈与工程约束

{{TECH_STACK}}

## 3. 代码实现规范

### 3.1 Vue 组件

- 统一使用 `<script setup lang="ts">`；组件文件使用 PascalCase（如 `UserCard.vue`），页面目录使用 camelCase，入口为 `views/<camelCase>/index.vue`（如 `views/userProfile/index.vue`）。
- SFC 顺序：`<script setup>` → `<template>` → `<style scoped>`；样式默认 `scoped`，需要穿透时使用 `:deep()` 并注明原因。
- `defineProps` / `defineEmits` 使用类型泛型；默认值用 `withDefaults`；`v-model` 用 `defineModel`。
- 模板保持声明式：复杂表达式抽成 `computed` 或方法；`v-for` 必须提供稳定唯一 `key`；禁止 `v-if` 与 `v-for` 写在同一元素。
- 组件只通过 props / emits / slots 通信；禁止直接修改 props；禁止子组件直接操作父组件状态。
- 单文件超过约 300 行、或模板嵌套超过 4 层时，拆分组件或抽取逻辑。

### 3.2 TypeScript

- 禁止 `any`；无法确定类型时使用 `unknown` 并通过类型守卫收窄。
- 类型导入使用 `import type`；公共类型放在 `src/types/` 或模块内 `types.ts`。
- 对外 Props/API 形状优先 `interface`；联合类型、工具类型使用 `type`；禁止 `enum`，使用 `as const` + 联合类型。
- 非空断言 `!` 仅用于已证明非空的场景，并写明原因；否则显式判空。
- 禁止 `as unknown as T` 双重断言；禁止对未校验的 JSON 直接断言类型。

### 3.3 函数与逻辑

- 函数不超过约 40 行、参数不超过 3 个（更多时使用对象参数）；职责单一。
- 优先早返回；`if` 嵌套不超过 3 层；禁止嵌套三元表达式。
- 默认使用 `const`；模块级可变状态必须说明生命周期与清理方式。
- 纯函数放 `utils/` 并可独立测试；副作用集中在 composable、API 层或组件生命周期。
- 禁止魔法数字/字符串：提取为常量或配置；常量使用 `UPPER_SNAKE_CASE`。
- 异步逻辑必须处理失败（`try/catch` 或 `.catch`）；禁止 floating promise，`void` 需明确标注。
- 定时器、事件监听、`watch`、`ResizeObserver`、`requestAnimationFrame` 等必须在 `onUnmounted` / `onScopeDispose` 中清理。

### 3.4 响应式

- 派生状态使用 `computed`，不要用 `watch` 复制状态。
- `watch` 只用于副作用；避免对大对象使用 `deep: true`；必要时使用 `watchEffect` 并明确依赖。
- `ref` 用于基本类型或整体替换，`reactive` 用于对象；禁止解构 `reactive` 丢失响应性。
- store 状态只能通过 action 修改；组件不得直接改其他 store 的 state。

## 4. 命名规范

| 对象       | 规则                               | 示例                              |
| ---------- | ---------------------------------- | --------------------------------- |
| 组件文件   | PascalCase.vue                     | `UserCard.vue`                    |
| 页面       | `views/<camelCase>/index.vue`      | `views/userProfile/index.vue`     |
| 页面接口   | `views/<camelCase>/api/index.ts`   | `views/userProfile/api/index.ts`  |
| composable | `use` + PascalCase；文件 camelCase | `useUserInfo.ts`                  |
| store      | `use` + 名词 + `Store`             | `useUserStore.ts`                 |
| 工具函数   | camelCase，动词开头                | `formatDate.ts`                   |
| 常量       | UPPER_SNAKE_CASE                   | `MAX_PAGE_SIZE`                   |
| 类型/接口  | PascalCase                         | `UserProfile`                     |
| 变量/函数  | camelCase                          | `userList` / `fetchUserList`      |
| 布尔值     | `is/has/can/should` + 语义         | `isLoading` / `hasPermission`     |
| 事件处理   | `handle` + 事件                    | `handleSubmit`                    |
| 自定义事件 | kebab-case                         | `update:modelValue` / `row-click` |
| CSS 类     | kebab-case / BEM                   | `.user-card__title--active`       |
| i18n key   | 模块.语义                          | `user.profile.title`              |
| 路由 name  | PascalCase                         | `UserProfile`                     |
| 环境变量   | `VITE_` + UPPER_SNAKE              | `VITE_API_BASE_URL`               |

- 页面目录/文件名统一使用 lowerCamelCase（如 `userProfile`）；错误码等框架约定目录（`403`、`404`）除外。
- 禁止拼音、单字母、`tmp`、`data1`、`foo` 等无意义命名；缩写仅限 `id`、`url`、`api`、`http` 等通用词。
- 名称必须与职责一致；重命名时同步更新引用、路由、i18n key 与文档。

## 5. 逻辑拆分与复用

- 分层：`views`（页面编排）→ `components`（展示与交互）→ `hooks`（有状态逻辑）→ `utils`（纯函数）→ `api`（请求定义）→ `stores`（跨页面状态）。
- 接口分层：页面/业务接口放 `views/<camelCase>/api/index.ts`；全局通用或跨页面接口放 `src/api/<module>.ts`；页面与组件不得直接写 axios。
- 依赖方向只能自上而下：`utils` 不依赖 Vue/Router/Store；`api` 不依赖组件；`components` 不依赖 `views`。
- 出现以下信号时立即拆分：函数超过 40 行、组件超过 300 行、同一逻辑复制 2 次、模板嵌套超过 4 层、props 超过 5 个。
- 抽取优先级：组件 > composable > 纯函数；不要为一次性逻辑创建抽象。
- 复用代码必须收敛到单一实现；修改时同步检查所有调用方，禁止复制后各自演化。
- 共享类型放 `types` 或 API 模块导出；禁止在多个文件重复声明同一业务类型。
- Monorepo 中跨应用复用必须下沉到 `shared/`；`shared` 不得依赖具体 app、路由或 UI 库。

## 6. 注释与文档规范

- 注释解释「为什么这样做 / 行为边界 / 约束」，不复述代码表面行为。
- 导出的函数、类型、composable、组件 props 必须写 JSDoc：首行摘要 + `@description` + `@param` / `@returns`；必要处补 `@example`。
- 文件头仅在模块职责不直观时添加，说明模块边界与依赖方向；不要写作者、日期、改动历史。
- 行内注释放在被说明代码上方，用于非显而易见的逻辑、兼容处理、性能取舍。
- TODO 统一格式：`// TODO(owner): 具体事项与触发条件`；禁止提交无主 TODO 或注释掉的旧实现。
- 中英文标点、术语保持统一；专有名词（Vue、Pinia、API）使用官方写法。

## 7. 条件模块规范

{{FEATURE_RULES}}

{{PRO_RULES}}

## 8. 样式与可访问性

- 组件样式默认 `scoped`；全局样式只放 `src/assets/styles/`，禁止在组件中写全局选择器。
- 颜色、间距、圆角、阴影优先使用主题变量/设计 token；禁止硬编码品牌色与重复魔法值。
- 禁止 `!important`；确实需要覆盖第三方样式时使用 `:deep()` 并注明原因与范围。
- 可访问性：可交互元素使用语义化标签或 `role`；表单控件必须有可关联的 `label`；图片提供 `alt`；支持键盘操作与可见焦点。
- 移动端：触控目标不小于 44×44px；使用 `100dvh` 与安全区变量；禁止禁止用户缩放。

## 9. 性能约束

- 路由页面保持懒加载；不要在首屏同步引入重型依赖或全量 UI 库。
- `keep-alive` 只缓存确实需要保留状态的页面；离开页面时清理订阅与定时器。
- 大列表使用分页/虚拟滚动；避免在模板中执行昂贵计算，抽成 `computed`。
- 图片按需加载并声明尺寸；避免布局抖动；第三方脚本延迟加载。
- 新增依赖前评估体积与替代方案；禁止为单一功能引入大型工具库。

## 10. 安全约束

- 禁止将用户输入直接交给 `v-html`；确需渲染富文本时必须先消毒并注明来源。
- 禁止在代码、注释、日志中写入密钥、令牌、内网地址；使用环境变量并维护 `.env.example`。
- 所有外部链接使用 `rel="noopener noreferrer"`；跳转参数必须校验同源，禁止开放重定向。
- 文件上传/下载校验类型与大小；错误信息不泄露堆栈、路径或内部标识。
- 权限判断不能只依赖前端；敏感操作必须由后端再次校验。

## 11. 质量门禁

{{COMMANDS}}

- 提交前必须通过 `lint-staged` 与 `commit-msg` 钩子；禁止 `--no-verify`。
- 新增/修改行为必须补充或更新对应 skill、README 或本文件说明。
- UI/交互变更必须在浏览器中验证：桌面 + 移动宽度、明暗主题、空态/错误态/加载态。
- 构建失败、类型报错、lint 报错必须在提交前修复，不得带入主分支。

## 12. Git 与提交规范

- 使用 Conventional Commits：`feat|fix|refactor|perf|docs|test|chore|style(scope): subject`。
- 一次提交只做一件事；禁止把无关重构、格式化、依赖升级混入功能提交。
- subject 使用中文或英文均可，但同一仓库保持一致；正文说明「为什么」与影响范围。
- 不提交生成产物、构建目录、本地配置与调试文件；遵循 `.gitignore`。

## 13. AI 协作规则

- 修改前先读本文件、对应 {{SKILLS_GLOB}}/SKILL.md 与邻近代码，沿用现有模式与命名。
- 保持最小 diff：不重排无关代码、不批量格式化未修改文件、不删除未理解的逻辑。
- 不虚构 API、组件、配置项或命令；不确定时先查源码/文档，仍不确定则询问。
- 行为变更必须同步更新文档与 skill；新增依赖、修改构建/路由/状态方案前先说明方案与影响。
- 不执行破坏性命令（删除目录、重置分支、强推）除非用户明确要求；不读取/输出密钥。
- 完成后说明：改了什么、为什么、如何验证、遗留风险。

## 14. 变更自查清单

- [ ] 结构与依赖方向符合第 1、5 节
- [ ] 命名符合第 4 节，无拼音/无意义缩写
- [ ] 无 `any`、`@ts-ignore`、`console.log`、死代码
- [ ] props / emits / 类型完整，副作用已清理
- [ ] 重复逻辑已抽取，未新增复制粘贴
- [ ] 注释解释 why，导出 API 有 JSDoc
- [ ] 条件模块规范（路由/状态/请求/i18n/主题/UI）已遵守
- [ ] {{LINT_COMMAND}}、{{BUILD_COMMAND}} 通过
- [ ] 浏览器验证交互、响应式、可访问性
- [ ] 文档 / skill / 本文件已同步

## 15. 功能模块速查（skills 索引）

{{SKILLS}}
