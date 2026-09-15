# Theme 主题切换

提供 light / dark / system（跟随系统）三种主题偏好切换功能，支持与 Tailwind CSS 集成。

## 功能特性

- 支持浅色 (light)、深色 (dark)、跟随系统 (system) 三种主题偏好
- system 模式基于 `prefers-color-scheme` 实时监听系统主题变化
- CSS 应用方式为 class 类名（`html.dark`），自动持久化用户偏好到 localStorage
- CSS 变量直接定义在 main.css 中，开箱即用
- 与 Tailwind CSS 兼容（使用 class 模式切换 dark class）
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
  defaultTheme: 'light', // 'light' | 'dark'
  storageKey: '__theme__',
})
```

### 方式 2: 组件内创建（在根组件 setup 中）

```typescript
import { useTheme } from '@/theme'

// 传入配置时，创建并 provide store
const { theme, setTheme } = useTheme({ defaultTheme: 'light' })
```

### 方式 3: 组件内消费（子组件中）

```typescript
import { useTheme } from '@/theme'

// 不传参数时，inject 现有 store
const { theme, setTheme, themeOptions } = useTheme()

// 设置主题
setTheme('dark')
```

### useTheme 返回值

```typescript
const {
  theme, // Ref<Theme> - 解析后的当前主题（'light' | 'dark'，system 时跟随系统）
  preference, // Ref<ThemePreference> - 当前主题偏好（'light' | 'dark' | 'system'）
  setTheme, // (theme: ThemePreference) => void - 设置主题偏好
  themeOptions, // ThemeOption[] - 主题选项列表（含 system）
} = useTheme()
```

### ThemeProvider 无渲染组件

使用 `ThemeProvider` 组件可以方便地在模板中获取主题状态：

```vue
<script setup>
import ThemeProvider from '@/theme/ThemeProvider.vue'
</script>

<template>
  <ThemeProvider v-slot="{ theme, themeOptions, setTheme }">
    <!-- 显示当前主题 -->
    <p>当前主题: {{ theme }}</p>

    <!-- 主题切换按钮 -->
    <button
      v-for="option in themeOptions"
      :key="option.value"
      :class="{ active: theme === option.value }"
      @click="setTheme(option.value)"
    >
      {{ option.label }}
    </button>
  </ThemeProvider>
</template>
```

### Slot Props

| 属性           | 类型                      | 说明           |
| -------------- | ------------------------- | -------------- |
| `theme`        | `Ref<Theme>`              | 当前主题设置   |
| `themeOptions` | `Array<{ value, label }>` | 主题选项列表   |
| `setTheme`     | `(theme: Theme) => void`  | 设置主题的方法 |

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

| 变量名                       | 说明             |
| ---------------------------- | ---------------- |
| `--color-background`         | 主背景色         |
| `--color-background-soft`    | 次级背景色       |
| `--color-background-mute`    | 静默背景色       |
| `--color-foreground`         | 主文字色         |
| `--color-foreground-soft`    | 次级文字色       |
| `--color-foreground-mute`    | 静默文字色       |
| `--color-border`             | 边框色           |
| `--color-border-soft`        | 次级边框色       |
| `--color-primary`            | 主色调           |
| `--color-primary-soft`       | 主色调（浅）     |
| `--color-primary-foreground` | 主色调上的文字色 |
| `--color-success`            | 成功色           |
| `--color-warning`            | 警告色           |
| `--color-danger`             | 错误色           |
| `--shadow-sm`                | 小阴影           |
| `--shadow`                   | 默认阴影         |
| `--shadow-md`                | 中等阴影         |
| `--shadow-lg`                | 大阴影           |

## 配置选项

| 选项           | 类型                | 默认值        | 说明                  |
| -------------- | ------------------- | ------------- | --------------------- |
| `defaultTheme` | `'light' \| 'dark' \| 'system'` | `'light'`     | 默认主题偏好          |
| `storageKey`   | `string`            | `'__theme__'` | localStorage 存储键名 |

## 与 Tailwind CSS 集成

Theme 功能与 Tailwind CSS 完全兼容：

- 使用 `class` 模式在根元素上切换 `dark` class
- 安装时会在 `index.html` 注入同步主题脚本，避免深色用户刷新时闪现亮色（FOUC）
- CSS 变量定义在 `main.css` 中，可以独立使用
- 如果安装了 Tailwind，可以使用 Tailwind 的 `dark:` 前缀类名
- Layout 组件使用 `ThemeProvider` 和 Ant Design Vue 的 `useToken()`，自动适配主题，不依赖 CSS 变量

### 使用 Tailwind 类名

```vue
<template>
  <div class="bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-50">
    <!-- 内容 -->
  </div>
</template>
```

## 与 UI 库集成

### 配合 Element Plus

```typescript
// main.ts
import Theme from '@/theme'
app.use(Theme)
// Element Plus 会自动识别 html.dark 类名
```

### 配合 Ant Design Vue

```typescript
import { theme } from 'ant-design-vue'
import { useTheme } from '@/theme'

// 在组件中
const { theme: currentTheme } = useTheme()
const algorithm = computed(() =>
  currentTheme.value === 'dark' ? theme.darkAlgorithm : theme.defaultAlgorithm,
)
```

## 项目结构

安装后会在项目中创建以下结构：

```
src/
├── theme/
│   ├── index.ts           # 插件入口
│   ├── useTheme.ts        # Theme Hook
│   ├── ThemeProvider.vue   # 无渲染组件
│   └── theme.d.ts         # 类型定义
└── assets/
    └── styles/
        └── main.css       # CSS 变量定义在此文件中
```

CSS 变量直接定义在 `main.css` 中，包括 `:root` 和 `:root.dark` 的主题变量。
