---
name: vue-i18n
description: 本项目国际化（src/i18n）速查：语言包组织与嵌套目录 key 规则、LocaleMessageType 类型扩展、语言探测与持久化链路、LocaleProvider/LocaleSwitcher。涉及新增语言或命名空间、切换语言、t() 键名类型提示时查阅。
---

# Vue I18n 国际化（src/i18n）

## API 速查

| 导出                      | 类型                       | 说明                                                      |
| ------------------------- | -------------------------- | --------------------------------------------------------- |
| `i18n`（default）         | I18n 实例                  | `legacy: false`，注册于 main.ts                           |
| `setGlobalLocale(locale)` | `(locale: string) => void` | 设置全局语言（持久化 + 同步 HTML lang）                   |
| `getGlobalLocale()`       | `() => string`             | 读取当前全局语言                                          |
| `getInitLocale()`         | `() => string`             | 初始语言解析（安装时已执行一次）                          |
| `LocaleProvider`          | Component                  | scoped slot 透传 `locale` / `localeOptions` / `setLocale` |

## 语言包组织

`src/i18n/locales/<locale>/` 下按命名空间分文件（json/json5/js/ts 均支持，Vite glob 自动加载）：

```
locales/
├── zh-CN/common.json     → t('common.confirm')
├── zh-CN/auth.json       → t('auth.xxx')（新命名空间，见下方类型扩展）
├── zh-TW/...
└── en-US/...
```

**嵌套目录 key 规则**：子目录按 `/` 拆分为多层对象——`locales/zh-CN/modules/auth.json` 的键通过 `t('modules.auth.xxx')` 访问（不与顶层命名空间混淆）。

## 行为契约

- **初始语言探测链**：localStorage（`__language__`，仅接受已有语言包）→ 浏览器语言精确匹配 → 基础语言匹配（`zh` → `zh-CN`）→ `zh-CN` → 首个可用语言；
- **持久化与 DOM 同步**：`setGlobalLocale` 写 localStorage 并同步 `document.documentElement.lang`；
- **fallbackLocale**：固定 `zh-CN`（缺失键回退到简体中文语言包）；
- **UI 库内置文案**：antd / antdv-next 同步到 App.vue 的 `a-config-provider :locale`；antdv-next-mobile 同步到 Layout 的 `am-config-provider :locale`，`zh-TW` 无语言包时回退 `zh-CN`；
- **dayjs 默认语言**：未启用 i18n 时 App.vue 固定 `dayjs.locale('zh-cn')`；启用后 `antdLocale` 使用 `ref`，由 `watchEffect` 同步 `antdLocale.value` 与 dayjs locale；
- **选项过滤**：LocaleProvider 的语言候选按 `availableLocales` 动态过滤——只列出实际存在语言包的选项，漏配语言包时该项不出现；
- **t() 类型提示**：`i18n.d.ts` 将 `LocaleMessageType` 扩展进 vue-i18n 的 `DefineLocaleMessage`，键名智能提示基于 zh-CN schema。

## 类型扩展（新增命名空间必读）

`LocaleMessageType`（`index.ts` 内）以 zh-CN 为 schema 源，**每新增一个命名空间需同步一行映射**，否则 `t('新命名空间.xxx')` 无键名推导（运行时仍生效）：

```ts
export type LocaleMessageType = {
  common: typeof import('@/i18n/locales/zh-CN/common.json')
  auth: typeof import('@/i18n/locales/zh-CN/auth.json') // ← 新增时补此行
}
```

新增语言：在 `locales/<locale>/` 放语言包 + 在 `LocaleProvider.vue` 的 `allLocaleOptions` 补条目（label 显示名）。

## 典型用法

```ts
import { useI18n } from 'vue-i18n'
import { setGlobalLocale } from '@/i18n'

const { t } = useI18n()
t('common.confirm')

setGlobalLocale('en-US')
```
