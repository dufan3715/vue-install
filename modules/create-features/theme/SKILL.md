---
name: theme
description: 本项目主题切换（src/theme）速查：useTheme Hook、ThemeProvider、light/dark/system 三态、CSS 变量清单与 dark class 约定。涉及深浅色切换、主题持久化、FOUC 防护、CSS 变量取色时查阅。
---

# Theme 主题切换（src/theme）

## API 速查

| 导出                         | 类型                                                                 | 说明                                                           |
| ---------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------- |
| `useTheme()`                 | `() => { theme, preference, setTheme, themeOptions, resolvedTheme }` | 主题 Hook（inject 现有 store，或未提供时回退模块级兜底 store） |
| `ThemeProvider`              | Component                                                            | 以 scoped slot 暴露 useTheme 同形状状态                        |
| default export               | Vue Plugin                                                           | `app.use(theme, options)`，provide 主题 store                  |
| `createThemeStore(options?)` | factory                                                              | 显式创建 store（插件内部使用）                                 |
| `themeOptions`               | 常量数组                                                             | 浅色/深色/跟随系统 三选项（value + 中文 label）                |

### `ThemeConfig` 插件选项

| 属性           | 类型              | 默认值        | 说明                     |
| -------------- | ----------------- | ------------- | ------------------------ |
| `defaultTheme` | `ThemePreference` | `'light'`     | 无持久化记录时的初始偏好 |
| `storageKey`   | `string`          | `'__theme__'` | localStorage 持久化键名  |

`useTheme()` 返回：

| 属性           | 类型                           | 说明                                        |
| -------------- | ------------------------------ | ------------------------------------------- |
| `preference`   | `Ref<ThemePreference>`         | 用户偏好（light/dark/system）               |
| `theme`        | `ComputedRef<Theme>`           | 解析后的实际主题（system 时跟随系统，实时） |
| `setTheme(t)`  | `(t: ThemePreference) => void` | 设置偏好并持久化 + 同步 DOM                 |
| `themeOptions` | 常量                           | 选项列表（渲染切换 UI 用）                  |

## 行为契约

- **DOM 应用方式**：class 模式——深色时根节点加 `dark` class（Tailwind dark mode 兼容），并同步 `style.colorScheme`；
- **system 偏好**：`matchMedia('(prefers-color-scheme: dark)')` 实时监听，系统切换时自动重应用；
- **持久化**：偏好写入 `localStorage[storageKey]`，仅接受 light/dark/system 三个字面量；
- **SSR 守卫**：`window`/`document`/`matchMedia` 不存在时各函数返回安全默认值（light）；
- **FOUC 防护**：`index.html` 内的同步脚本在渲染前读取 localStorage 并预置 dark class（安装 theme 时自动注入，带 `data-vue-install="theme-init"` 标记）；
- **useTheme 兜底**：未经过插件 install 直接调用时回退到模块级共享 store。

## CSS 变量（src/assets/styles/main.css，安装时自动注入）

深浅两套：`:root`（浅色）与 `:root.dark`（深色）各提供——

| 类别   | 变量                                                       |
| ------ | ---------------------------------------------------------- |
| 背景   | `--color-background` / `-soft` / `-mute`                   |
| 前景   | `--color-foreground` / `-soft` / `-mute`                   |
| 边框   | `--color-border` / `-soft`                                 |
| 主色   | `--color-primary` / `-soft` / `-foreground`                |
| 语义色 | `--color-success` / `--color-warning` / `--color-danger`   |
| 阴影   | `--shadow-sm` / `--shadow` / `--shadow-md` / `--shadow-lg` |

```css
.card {
  background: var(--color-background-soft);
  border: 1px solid var(--color-border);
}
```

## 典型用法

```ts
import { useTheme } from '@/theme'

const { theme, setTheme } = useTheme()
setTheme('dark') // 或 'light' / 'system'
```

## 扩展点

- **切换 UI**：装 UI 库 + Layout 后由脚手架注入 `ThemeSwitcher` 组件（Header 内占位符替换）；独立使用时遍历 `themeOptions` 自行渲染；
- **自定义变量**：向 main.css 的 `:root` / `:root.dark` 追加同名约定变量即可被全站消费。
