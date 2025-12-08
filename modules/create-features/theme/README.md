# Theme 主题切换

提供 dark/light/system 三种主题模式切换功能。

## 功能特性

- 支持浅色 (light)、深色 (dark)、跟随系统 (system) 三种主题模式
- 支持两种 CSS 应用方式：class 类名 或 data-theme 属性
- 自动持久化用户偏好到 localStorage
- 提供 CSS 变量模板，开箱即用
- 提供无渲染组件 `ThemeProvider`，方便与 UI 集成
- 提供 `useTheme` Hook，采用 provide/inject 模式

## 安装

```bash
pnpm create @nicecode/frontend features theme
```

## 使用方法

### 方式 1: 插件模式（推荐）

在 `main.ts` 中注册插件（脚手架会自动添加）：

```typescript
import Theme from '@/theme'

// 使用默认配置
app.use(Theme)

// 或自定义配置
app.use(Theme, {
  attribute: 'class', // 'class' | 'data-theme'
  defaultTheme: 'system', // 'light' | 'dark' | 'system'
  storageKey: '__theme__',
})
```

### 方式 2: 组件内创建（在根组件 setup 中）

```typescript
import { useTheme } from '@/theme'

// 传入配置时，创建并 provide store
const { theme, setTheme } = useTheme({ defaultTheme: 'system' })
```

### 方式 3: 组件内消费（子组件中）

```typescript
import { useTheme } from '@/theme'

// 不传参数时，inject 现有 store
const { theme, resolvedTheme, setTheme, themeOptions } = useTheme()

// 设置主题
setTheme('dark')
```

### useTheme 返回值

```typescript
const {
  theme,           // Ref<Theme> - 当前主题设置
  resolvedTheme,   // Readonly<Ref<ResolvedTheme>> - 解析后的实际主题
  setTheme,        // (theme: Theme) => void - 设置主题方法
  themeOptions     // ThemeOption[] - 主题选项列表
} = useTheme()
```

### ThemeProvider 无渲染组件

使用 `ThemeProvider` 组件可以方便地在模板中获取主题状态：

```vue
<script setup>
import ThemeProvider from '@/theme/ThemeProvider.vue'
</script>

<template>
  <ThemeProvider v-slot="{ theme, resolvedTheme, themeOptions, setTheme }">
    <!-- 显示当前主题 -->
    <p>当前主题: {{ theme }}</p>
    <p>实际主题: {{ resolvedTheme }}</p>

    <!-- 主题切换按钮 -->
    <button
      v-for="option in themeOptions"
      :key="option.value"
      :class="{ active: theme === option.value }"
      @click="setTheme(option.value)"
    >
      {{ option.icon }} {{ option.label }}
    </button>
  </ThemeProvider>
</template>
```

### Slot Props

| 属性 | 类型 | 说明 |
| --- | --- | --- |
| `theme` | `Ref<Theme>` | 当前主题设置 |
| `resolvedTheme` | `Ref<ResolvedTheme>` | 解析后的实际主题 |
| `themeOptions` | `Array<{ value, label, icon }>` | 主题选项列表 |
| `setTheme` | `(theme: Theme) => void` | 设置主题的方法 |

## CSS 变量

主题模块提供了一套完整的 CSS 变量，可以直接在样式中使用：

```css
.my-component {
  background-color: var(--color-background);
  color: var(--color-foreground);
  border: 1px solid var(--color-border);
}

.primary-button {
  background-color: var(--color-primary);
  color: var(--color-primary-foreground);
}
```

### 可用变量

| 变量名 | 说明 |
| --- | --- |
| `--color-background` | 主背景色 |
| `--color-background-soft` | 次级背景色 |
| `--color-background-mute` | 静默背景色 |
| `--color-foreground` | 主文字色 |
| `--color-foreground-soft` | 次级文字色 |
| `--color-foreground-mute` | 静默文字色 |
| `--color-border` | 边框色 |
| `--color-border-soft` | 次级边框色 |
| `--color-primary` | 主色调 |
| `--color-primary-soft` | 主色调（浅） |
| `--color-primary-foreground` | 主色调上的文字色 |
| `--color-success` | 成功色 |
| `--color-warning` | 警告色 |
| `--color-danger` | 错误色 |
| `--shadow-sm` | 小阴影 |
| `--shadow` | 默认阴影 |
| `--shadow-md` | 中等阴影 |
| `--shadow-lg` | 大阴影 |

## 配置选项

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `attribute` | `'class' \| 'data-theme'` | `'class'` | 主题属性应用方式 |
| `defaultTheme` | `'light' \| 'dark' \| 'system'` | `'system'` | 默认主题 |
| `storageKey` | `string` | `'__theme__'` | localStorage 存储键名 |

## 与 UI 库集成

### 配合 Element Plus

```typescript
// main.ts
import Theme from '@/theme'
app.use(Theme)
// Element Plus 会自动识别 html.dark 类名
```

### 配合 Naive UI

```typescript
import { darkTheme } from 'naive-ui'
import { useTheme } from '@/theme'

// 在组件中
const { resolvedTheme } = useTheme()
const naiveTheme = computed(() => (resolvedTheme.value === 'dark' ? darkTheme : null))
```
