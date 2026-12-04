/**
 * @file 功能特性清单字典
 * @description
 * 维护脚手架支持单独安装的所有功能、UI 库、组件及 Hook 的元数据，
 * 包括前置依赖条件、将创建的文件/目录、将修改的文件以及将引入的依赖包。
 */

export const featureManifests = {
  // ═══════════════════════════════════════════
  // 功能模块 (feature:*)
  // ═══════════════════════════════════════════
  'feature:vue-router': {
    name: '🧭 Vue Router 路由管理',
    description: '添加 Vue Router 路由管理及自动路由配置',
    requires: {
      vueProject: true,
    },
    effects: {
      creates: [
        'src/router/index.ts',
        'src/router/router.d.ts',
        '.agents/skills/vue-router/SKILL.md',
      ],
      modifies: ['package.json (添加 vue-router 依赖)', 'src/main.ts (导入并注册 router)'],
      dependencies: ['vue-router (^5.5.1)'],
      notes: '安装后需执行 pnpm install 安装新依赖',
    },
  },
  'feature:pinia': {
    name: '🍍 Pinia 状态管理',
    description: '添加 Pinia 状态管理及示例 Store',
    requires: {
      vueProject: true,
    },
    effects: {
      creates: ['src/stores/useUserStore.ts', '.agents/skills/pinia/SKILL.md'],
      modifies: [
        'package.json (添加 pinia 依赖)',
        'src/main.ts (导入并注册 pinia)',
        'vite.config.ts (若存在则配置 auto-import)',
      ],
      dependencies: ['pinia (^4.1.0)'],
      notes: '安装后需执行 pnpm install 安装新依赖',
    },
  },
  'feature:vue-i18n': {
    name: '🌐 国际化 (i18n)',
    description: '添加 vue-i18n 多语言国际化支持',
    requires: {
      vueProject: true,
    },
    effects: {
      creates: [
        'src/i18n/index.ts',
        'src/i18n/i18n.d.ts',
        'src/i18n/LocaleProvider.vue',
        'src/i18n/locales/zh-CN/common.json',
        'src/i18n/locales/zh-TW/common.json',
        'src/i18n/locales/en-US/common.json',
        '.agents/skills/vue-i18n/SKILL.md',
      ],
      modifies: [
        'package.json (添加 vue-i18n 依赖)',
        'src/main.ts (导入并注册 i18n)',
        'src/App.vue (antd locale 与 i18n 同步)',
        'src/components/Layout/Header.vue (接入 LocaleSwitcher)',
      ],
      dependencies: ['vue-i18n (^11.4.23)'],
      notes: '安装后需执行 pnpm install 安装新依赖',
    },
  },
  'feature:theme': {
    name: '🎨 主题切换 (Theme)',
    description: '添加 dark/light/system 响应式主题切换功能',
    requires: {
      vueProject: true,
    },
    effects: {
      creates: [
        'src/theme/index.ts',
        'src/theme/useTheme.ts',
        'src/theme/ThemeProvider.vue',
        'src/theme/theme.d.ts',
        'src/components/ThemeSwitcher/index.vue (若存在 Layout)',
        '.agents/skills/theme/SKILL.md',
      ],
      modifies: [
        'src/main.ts (导入并初始化主题系统)',
        'src/assets/styles/main.css (注入主题 CSS 变量)',
        'index.html (注入同步主题初始化脚本)',
        'src/App.vue / src/components/Layout/index.vue (接入 currentTheme)',
      ],
      dependencies: ['无需额外依赖（原生 CSS 变量 + Vue Composition API）'],
      notes: '组件已支持系统明暗变化自动监听响应',
    },
  },
  'feature:pro-components': {
    name: '🧩 Pro 高级组件 (ProForm/ProTable)',
    description: '按项目已安装的基础 UI 库，安装对应的 @qin-ui/*-pro 高级组件',
    requires: {
      vueProject: true,
      packagesAny: ['ant-design-vue', 'antdv-next', '@antdv-next/mobile', 'element-plus', 'vant'],
    },
    effects: {
      creates: ['.agents/skills/<pkg>/SKILL.md（安装依赖后手动执行 init-ai 生成）'],
      modifies: [
        'package.json (添加 @qin-ui/*-pro 依赖)',
        'src/App.vue (根部包裹 ProComponentProvider)',
      ],
      dependencies: [
        '@qin-ui/antd-vue-pro / antdv-next-pro / antdv-next-mobile-pro / element-plus-pro / vant-pro（按 UI 库自动选择）',
      ],
      notes: '需先安装基础 UI 库；创建流程完成后自动执行精确版本的 init-ai，失败时提示手动命令',
    },
  },
  'feature:tailwindcss': {
    name: '🎨 Tailwind CSS',
    description: '添加 Tailwind CSS v4 原子化样式框架支持',
    browserSupport: {
      firefox: 128,
      reason: 'Tailwind CSS 4',
    },
    requires: {
      vueProject: true,
    },
    effects: {
      creates: ['.agents/skills/tailwindcss/SKILL.md'],
      modifies: [
        'package.json (添加 tailwindcss 与 @tailwindcss/vite 依赖)',
        'vite.config.ts (注入 tailwindcss 插件)',
        'src/assets/styles/main.css (引入 @import "tailwindcss")',
      ],
      dependencies: [
        'tailwindcss (^4.3.5)',
        '@tailwindcss/vite (^4.3.5)',
        'prettier-plugin-tailwindcss (^0.8.1)',
      ],
      notes: '需在项目主样式文件（如 main.css）中引入 @import "tailwindcss";',
    },
  },
  'feature:less': {
    name: '📝 Less 预处理器',
    description: '添加 Less 预处理器及 Stylelint 支持',
    requires: {
      vueProject: true,
    },
    effects: {
      creates: ['.agents/skills/less/SKILL.md'],
      modifies: [
        'package.json (添加 less, stylelint-config-standard-less 依赖)',
        'stylelint.config.js (若存在则追加 extends 规则)',
      ],
      dependencies: ['less (^4.9.1)', 'stylelint-config-standard-less (^5.0.0)'],
      notes: '安装后需执行 pnpm install 安装新依赖',
    },
  },
  'feature:sass': {
    name: '💅 Sass/SCSS 预处理器',
    description: '添加 Sass/SCSS 预处理器及 Stylelint 支持',
    requires: {
      vueProject: true,
    },
    effects: {
      creates: ['.agents/skills/sass/SKILL.md'],
      modifies: [
        'package.json (添加 sass, stylelint-config-standard-scss 依赖)',
        'stylelint.config.js (若存在则追加 extends 规则)',
      ],
      dependencies: ['sass (^1.108.2)', 'stylelint-config-standard-scss (^18.0.0)'],
      notes: '安装后需执行 pnpm install 安装新依赖',
    },
  },
  'feature:axios': {
    name: '🌐 Axios 请求封装',
    description: '添加 Axios 统一拦截封装及自动集成',
    requires: {
      vueProject: true,
    },
    effects: {
      creates: [
        'src/utils/request/index.ts',
        'src/utils/request/types.ts',
        'src/utils/request/API.d.ts',
        'src/api/user.ts (仅当从 Pinia fallback 恢复时补齐)',
        '.agents/skills/axios/SKILL.md',
      ],
      modifies: [
        'package.json (添加 axios 依赖)',
        'src/utils/request/index.ts (接入 UI 提示、401 跳转与 Token)',
        'src/stores/useUserStore.ts (从 Pinia fallback 恢复用户 API 导入)',
      ],
      dependencies: ['axios (^1.21.1)'],
      notes:
        '若检测到 UI 库或 Token 模块将自动接入统一提示与鉴权拦截；先装 Pinia 时会自动恢复用户 API 导入',
    },
  },
  'feature:jsx': {
    name: '⚛️ JSX 支持',
    description: '添加 Vue 3 JSX/TSX 语法支持',
    requires: {
      vueProject: true,
    },
    effects: {
      creates: ['.agents/skills/jsx/SKILL.md'],
      modifies: [
        'package.json (添加 @vitejs/plugin-vue-jsx 依赖)',
        'vite.config.ts (注入 vueJsx 插件)',
        'tsconfig.json (配置 jsx: "preserve")',
      ],
      dependencies: ['@vitejs/plugin-vue-jsx (^5.1.6)'],
      notes: '安装后可在 .tsx / .jsx 文件中直接编写 Vue 组件',
    },
  },

  // ═══════════════════════════════════════════
  // UI 组件库 (ui-lib:*)
  // ═══════════════════════════════════════════
  'ui-lib:ant-design-vue': {
    name: '🎨 Ant Design Vue',
    description: '企业级后台 UI 组件库及按需引入解析器',
    browserSupport: {
      note: '官方支持最近 2 个版本',
    },
    requires: {
      vueProject: true,
    },
    effects: {
      creates: [],
      modifies: [
        'package.json (添加 ant-design-vue, @ant-design/icons-vue)',
        'vite.config.ts (配置 AntDesignVueResolver 自动导入)',
      ],
      dependencies: ['ant-design-vue (^4.2.6)', '@ant-design/icons-vue (^7.0.1)'],
      notes: '安装后需执行 pnpm install 安装新依赖',
    },
  },
  'ui-lib:antdv-next': {
    name: '🎨 Antdv Next',
    description: '基于 Ant Design Vue 的现代化组件库衍生版',
    browserSupport: {
      note: '官方支持最近 2 个版本',
    },
    requires: {
      vueProject: true,
    },
    effects: {
      creates: [],
      modifies: [
        'package.json (添加 antdv-next, @antdv-next/icons, @antdv-next/auto-import-resolver)',
        'vite.config.ts (配置 AntdvNextResolver 自动导入)',
      ],
      dependencies: [
        'antdv-next (^1.8.3)',
        '@antdv-next/icons (^1.1.2)',
        '@antdv-next/auto-import-resolver (^1.2.0)',
      ],
      notes: '安装后需执行 pnpm install 安装新依赖',
    },
  },
  'ui-lib:antdv-next-mobile': {
    name: '🎨 Antdv Next Mobile',
    description: '基于 antdv-next 设计体系的移动端 Vue 3 组件库',
    browserSupport: {
      chrome: 111,
      ios: 16.2,
      reason: 'Antdv Next Mobile 依赖 color-mix()',
    },
    requires: {
      vueProject: true,
    },
    effects: {
      creates: [],
      modifies: [
        'package.json (添加 @antdv-next/mobile, @antdv-next/icons)',
        'vite.config.ts (配置 AntdvNextMobileResolver 自动导入)',
        'index.html (配置移动端 viewport 视口与 ontouchstart)',
        'tsconfig.app.json (添加 @antdv-next/mobile/global 全局组件类型)',
      ],
      dependencies: ['@antdv-next/mobile (^0.2.0)', '@antdv-next/icons (^1.1.2)'],
      notes: '安装后需执行 pnpm install 安装新依赖',
    },
  },
  'ui-lib:element-plus': {
    name: '🎨 Element Plus',
    description: '面向设计师和开发者的 Vue 3 组件库',
    browserSupport: {
      chrome: 85,
      edge: 85,
      firefox: 79,
      safari: 14.1,
      reason: 'Element Plus 2.5+',
    },
    requires: {
      vueProject: true,
    },
    effects: {
      creates: [],
      modifies: [
        'package.json (添加 element-plus, @element-plus/icons-vue)',
        'vite.config.ts (配置 ElementPlusResolver 自动导入)',
      ],
      dependencies: ['element-plus (^2.14.8)', '@element-plus/icons-vue (^2.3.2)'],
      notes: '安装后需执行 pnpm install 安装新依赖',
    },
  },
  'ui-lib:vant': {
    name: '🎨 Vant',
    description: '轻量、可定制的移动端 Vue 组件库',
    browserSupport: {
      chrome: 51,
      ios: 10,
      reason: 'Vant 4',
    },
    requires: {
      vueProject: true,
    },
    effects: {
      creates: [],
      modifies: [
        'package.json (添加 vant, @vant/auto-import-resolver, postcss-px-to-viewport-8-plugin)',
        'vite.config.ts (配置 VantResolver 自动导入)',
        'index.html (配置移动端 viewport 视口)',
      ],
      dependencies: [
        'vant (^4.10.2)',
        '@vant/auto-import-resolver (^1.3.0)',
        'postcss-px-to-viewport-8-plugin (^1.2.5)',
      ],
      notes: '安装后需执行 pnpm install 安装新依赖',
    },
  },

  // ═══════════════════════════════════════════
  // UI 组件 (ui-comp:*)
  // ═══════════════════════════════════════════
  'ui-comp:ant-design-vue:breadcrumb': {
    name: '🍞 Ant Design Vue - Breadcrumb 面包屑',
    description: '创建基于路由的面包屑导航组件',
    requires: {
      vueProject: true,
      packagesAll: ['vue-router'],
    },
    effects: {
      creates: ['src/components/Breadcrumb/index.vue'],
      modifies: [],
      dependencies: ['依赖已有的 vue-router 路由包'],
      notes: '可在页面或布局模板中通过 <Breadcrumb /> 直接使用',
    },
  },
  'ui-comp:ant-design-vue:layout': {
    name: '📐 Ant Design Vue - Layout 布局',
    description: '创建带侧边栏、顶部栏的面包屑与布局组件并包裹 App.vue',
    requires: {
      vueProject: true,
      packagesAny: ['ant-design-vue', 'antdv-next'],
      packagesAll: ['vue-router'],
    },
    effects: {
      creates: [
        'src/components/Layout/index.vue',
        'src/components/Layout/Header.vue',
        'src/components/Layout/Logo.vue',
        'src/components/Layout/Sider.vue',
        'src/components/Breadcrumb/index.vue (若未存在)',
        'src/components/ThemeSwitcher/index.vue (若启用 theme)',
        'src/components/LocaleSwitcher/index.vue (若启用 i18n)',
        '.agents/skills/ui-layout/SKILL.md',
      ],
      modifies: ['src/App.vue (导入 Layout 并包裹 <router-view>)'],
      dependencies: ['依赖 ant-design-vue (或 antdv-next) 以及 vue-router'],
      notes: '若项目中已安装 theme/i18n 将自动集成切换器',
    },
  },
  'ui-comp:ant-design-vue:locale-switcher': {
    name: '🌐 Ant Design Vue - LocaleSwitcher 语言切换',
    description: '创建多语言切换下拉组件',
    requires: {
      vueProject: true,
      packagesAny: ['ant-design-vue', 'antdv-next'],
      featureDirs: ['src/i18n'],
    },
    effects: {
      creates: ['src/components/LocaleSwitcher/index.vue'],
      modifies: ['若项目中存在 Layout 组件将自动接入对应插槽'],
      dependencies: ['依赖 ant-design-vue (或 antdv-next) 以及 @/i18n 模块'],
      notes: '可在 Header 或页面中直接引入 <LocaleSwitcher />',
    },
  },
  'ui-comp:ant-design-vue:theme-switcher': {
    name: '🌓 Ant Design Vue - ThemeSwitcher 主题切换',
    description: '创建明暗主题切换组件',
    requires: {
      vueProject: true,
      packagesAny: ['ant-design-vue', 'antdv-next'],
      featureDirs: ['src/theme'],
    },
    effects: {
      creates: ['src/components/ThemeSwitcher/index.vue'],
      modifies: ['若项目中存在 Layout 组件将自动接入对应插槽'],
      dependencies: ['依赖 ant-design-vue (或 antdv-next) 以及 @/theme 模块'],
      notes: '可在 Header 或页面中直接引入 <ThemeSwitcher />',
    },
  },
  'ui-comp:antdv-next-mobile:layout': {
    name: '📱 Antdv Next Mobile - Layout 移动端布局',
    description: '创建基于 NavBar / TabBar 的移动端布局组件并包裹 App.vue',
    requires: {
      vueProject: true,
      packagesAll: ['@antdv-next/mobile', 'vue-router'],
    },
    effects: {
      creates: [
        'src/components/Layout/index.vue',
        'src/components/Layout/Header.vue',
        'src/components/Layout/Footer.vue',
        '.agents/skills/ui-layout/SKILL.md',
      ],
      modifies: ['src/App.vue (导入 Layout 并包裹 <router-view>)'],
      dependencies: ['依赖已安装的 @antdv-next/mobile 依赖包以及 vue-router'],
      notes: '移动端布局自动适配安全区与 100dvh，配合 theme/i18n 自动注入切换器',
    },
  },
  'ui-comp:antdv-next-mobile:theme-switcher': {
    name: '🌓 Antdv Next Mobile - ThemeSwitcher 主题切换',
    description: '创建移动端明暗主题切换按钮',
    requires: {
      vueProject: true,
      packagesAll: ['@antdv-next/mobile'],
      featureDirs: ['src/theme'],
    },
    effects: {
      creates: ['src/components/ThemeSwitcher/index.vue'],
      modifies: ['若项目中存在 Layout 组件将自动接入 Header 右侧'],
      dependencies: ['依赖 @antdv-next/mobile 以及 @/theme 模块'],
      notes: '可在 NavBar 或页面中直接引入 <ThemeSwitcher />',
    },
  },
  'ui-comp:antdv-next-mobile:locale-switcher': {
    name: '🌐 Antdv Next Mobile - LocaleSwitcher 语言切换',
    description: '创建移动端语言切换动作面板',
    requires: {
      vueProject: true,
      packagesAll: ['@antdv-next/mobile'],
      featureDirs: ['src/i18n'],
    },
    effects: {
      creates: ['src/components/LocaleSwitcher/index.vue'],
      modifies: ['若项目中存在 Layout 组件将自动接入 Header 右侧'],
      dependencies: ['依赖 @antdv-next/mobile 以及 @/i18n 模块'],
      notes: '可在 NavBar 或页面中直接引入 <LocaleSwitcher />',
    },
  },
  'ui-comp:vant:layout': {
    name: '📱 Vant - Layout 移动端布局',
    description: '创建带头部与底部导航的移动端布局组件并包裹 App.vue',
    requires: {
      vueProject: true,
      packagesAll: ['vant'],
    },
    effects: {
      creates: [
        'src/components/Layout/index.vue',
        'src/components/Layout/Header.vue',
        'src/components/Layout/Footer.vue',
        '.agents/skills/ui-layout/SKILL.md',
      ],
      modifies: ['src/App.vue (导入 Layout 并包裹 <router-view>)'],
      dependencies: ['依赖已安装的 vant 依赖包'],
      notes: '移动端布局将自动适配视口和安全区域',
    },
  },

  // ═══════════════════════════════════════════
  // 通用 Hooks 与 Components
  // ═══════════════════════════════════════════
  'create-hooks:use-dict': {
    name: '🪝 useDict 字典 Hook',
    description: '创建字典查询 Hook（含 getOption/getLabel 及 API 占位）',
    requires: {
      vueProject: true,
    },
    effects: {
      creates: [
        'src/hooks/useDict.ts',
        'src/api/config.ts (若不存在则自动生成带类型定义的占位接口)',
      ],
      modifies: ['若目标文件已存在将在安装时提示覆盖确认'],
      dependencies: ['若已集成 Axios 则对接真实请求封装，否则提供本地 Mock 占位'],
      notes: '可在业务组件中通过 const { dictOptions } = useDict("gender") 使用',
    },
  },
  'create-components:mask-text': {
    name: '🧱 MaskText 文本脱敏组件',
    description: '创建敏感信息脱敏与一键查看组件',
    requires: {
      vueProject: true,
    },
    effects: {
      creates: ['src/components/MaskText/index.vue'],
      modifies: ['若目标文件已存在将在安装时提示覆盖确认'],
      dependencies: ['纯 Vue 组件，无需额外第三方依赖'],
      notes: '可在页面中直接通过 <MaskText text="13800138000" type="phone" /> 引用',
    },
  },
}

/**
 * 根据用户的选择 key 解析对应的元数据
 * @param {string} choice - 选择项标识 (如 "feature:vue-router", "ui-comp:ant-design-vue:theme-switcher")
 * @returns {object|null} 元数据对象
 */
export function getFeatureManifest(choice) {
  if (!choice) return null
  if (featureManifests[choice]) {
    return { ...featureManifests[choice], key: choice }
  }

  // 动态兜底匹配（防止未来新增组件或 Hook 未注册）
  if (choice.startsWith('ui-comp:')) {
    const [, libraryName, componentName] = choice.split(':')
    return {
      name: `🧩 ${libraryName} - ${componentName} 组件`,
      description: `安装 ${libraryName} 的 ${componentName} 组件`,
      requires: {
        vueProject: true,
        packagesAny: [libraryName],
      },
      effects: {
        creates: [`src/components/${componentName}/index.vue`],
        modifies: [],
        dependencies: [`依赖 ${libraryName}`],
        notes: '安装后可直接在项目中引用',
      },
      key: choice,
    }
  }

  return null
}
