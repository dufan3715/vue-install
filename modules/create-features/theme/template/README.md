# Theme 主题切换

支持 dark/light/system 三种主题模式切换。

## 使用方法

### 初始化

在 `main.ts` 中注册：

```typescript
import Theme from '@/theme'

app.use(Theme, {
  attribute: 'class', // 'class' | 'data-theme'
  defaultTheme: 'system',
  storageKey: '__theme__',
})
```

### 使用 Hook

```typescript
import { useTheme } from '@/theme'

// 不传参时 inject 现有 store
const { theme, resolvedTheme, setTheme, themeOptions } = useTheme()

// 设置主题
setTheme('dark')
```

### ThemeProvider 组件

```vue
<ThemeProvider v-slot="{ theme, resolvedTheme, themeOptions, setTheme }">
  <button
    v-for="option in themeOptions"
    :key="option.value"
    @click="setTheme(option.value)"
  >
    {{ option.icon }} {{ option.label }}
  </button>
</ThemeProvider>
```

## CSS 变量

```css
.my-element {
  background: var(--color-background);
  color: var(--color-foreground);
  border: 1px solid var(--color-border);
}
```
