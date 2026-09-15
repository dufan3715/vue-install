# Vue I18n 国际化模块

基于 `vue-i18n` 的多语言支持模块，提供全局与局部语言切换能力。

## 功能特性

- 自动加载 `locales/` 目录下的语言包（支持 `.json`、`.json5`、`.js`、`.ts`）
- 语言持久化存储（localStorage）
- 浏览器语言自动检测
- TypeScript 类型安全支持
- 提供 `LocaleProvider` 组件便于 UI 集成

## 使用指南

### 全局 Locale

全局语言适用于整个应用的翻译，是最常用的方式。

```vue
<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <h1>{{ t('common.welcome') }}</h1>
  <p>{{ t('common.hello') }}</p>
</template>
```

**切换全局语言：**

```ts
import { setGlobalLocale, getGlobalLocale } from '@/i18n'

// 获取当前语言
const currentLocale = getGlobalLocale()

// 切换语言
setGlobalLocale('zh-CN')
```

### 局部 Locale

局部语言仅在当前组件内生效，适用于组件级别的翻译覆盖。

```vue
<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t, locale } = useI18n({
  useScope: 'local',
  messages: {
    'en-US': { greeting: 'Hello from component!' },
    'zh-CN': { greeting: '来自组件的问候！' },
  },
})

// 仅影响当前组件
locale.value = 'zh-CN'
</script>

<template>
  <p>{{ t('greeting') }}</p>
</template>
```

### LocaleProvider 组件

使用 `LocaleProvider` 快速集成语言切换 UI：

```vue
<script setup lang="ts">
import LocaleProvider from '@/i18n/LocaleProvider.vue'
</script>

<template>
  <LocaleProvider v-slot="{ locale, localeOptions }">
    <select v-model="locale" @change="$emit('update:locale', locale)">
      <option v-for="opt in localeOptions" :key="opt.value" :value="opt.value">
        {{ opt.label }}
      </option>
    </select>
  </LocaleProvider>
</template>
```

## ⚠️ 类型提示说明

`LocaleMessageType` 基于 `zh-CN/common.json` 推导键名。新增命名空间（如 `auth.json`）时，
需在 `src/i18n/index.ts` 的 `LocaleMessageType` 中同步添加一行映射：

```ts
export type LocaleMessageType = {
  common: typeof import('@/i18n/locales/zh-CN/common.json')
  auth: typeof import('@/i18n/locales/zh-CN/auth.json')
}
```

否则 `t('auth.xxx')` 无法获得键名补全。

## 最佳实践

### 1. 语言包组织

按功能模块拆分语言文件：

```
locales/
├── en-US/
│   ├── common.json    # 通用文案
│   ├── auth.json      # 认证相关
│   └── dashboard.json # 仪表盘
└── zh-CN/
    ├── common.json
    ├── auth.json
    └── dashboard.json
```

使用时通过命名空间访问：

```ts
t('common.save') // 通用
t('auth.login') // 认证
t('dashboard.title') // 仪表盘
```

### 2. 带参数的翻译

```json
{ "greeting": "你好，{name}！" }
```

```ts
t('common.greeting', { name: '张三' })
// 输出: 你好，张三！
```

### 3. 复数处理

```json
{ "items": "没有项目 | {n} 个项目 | {n} 个项目" }
```

```ts
t('common.items', 0) // 没有项目
t('common.items', 1) // 1 个项目
t('common.items', 5) // 5 个项目
```

### 4. 类型安全

项目已配置 `i18n.d.ts`，提供完整的类型提示。添加新语言键时，确保在 `zh-CN/common.json` 中定义（作为类型基准）。

## 配置说明

| 配置项                 | 说明                                   |
| ---------------------- | -------------------------------------- |
| `fallbackLocale`       | 回退语言，默认 `zh-CN`                 |
| `LANGUAGE_STORAGE_KEY` | localStorage 键名，默认 `__language__` |
