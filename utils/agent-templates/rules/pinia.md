### 状态管理（Pinia）

- store 使用 setup 语法（`defineStore('useXxxStore', () => { ... })`），文件为 `src/stores/useXxxStore.ts`。
- 只存放跨页面共享状态；页面局部状态留在组件内，不要滥用全局 store。
- 通过 action 修改 state；组件禁止直接修改其他 store 的 state。
- getter 使用 `computed`；避免在 store 中保存可派生的冗余状态。
- store 不得直接依赖组件/DOM；全局 store 调用 `src/api`，页面专属接口由页面通过 `views/<camelCase>/api` 调用。
