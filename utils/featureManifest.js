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
    description: '添加 Vue Router 4 路由管理及自动路由配置',
    requires: {
      vueProject: true,
    },
    effects: {
      creates: ['src/router/index.ts', '.agents/skills/vue-router/SKILL.md'],
      modifies: ['package.json (添加 vue-router 依赖)', 'src/main.ts (导入并注册 router)'],
      dependencies: ['vue-router (^5.0.4)'],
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
      dependencies: ['pinia (^3.0.4)'],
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
        'src/i18n/locales/zh-CN.json',
        'src/i18n/locales/en-US.json',
        '.agents/skills/vue-i18n/SKILL.md',
      ],
      modifies: ['package.json (添加 vue-i18n 依赖)', 'src/main.ts (导入并注册 i18n)'],
      dependencies: ['vue-i18n (^11.1.3)'],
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
        'src/theme/vars.css',
        '.agents/skills/theme/SKILL.md',
      ],
      modifies: ['src/main.ts (导入并初始化主题系统)'],
      dependencies: ['无需额外依赖（原生 CSS 变量 + Vue Composition API）'],
      notes: '组件已支持系统明暗变化自动监听响应',
    },
  },
  'feature:tailwindcss': {
    name: '🎨 Tailwind CSS',
    description: '添加 Tailwind CSS v4 原子化样式框架支持',
    requires: {
      vueProject: true,
    },
    effects: {
      creates: ['.agents/skills/tailwindcss/SKILL.md'],
      modifies: [
        'package.json (添加 tailwindcss 与 @tailwindcss/vite 依赖)',
        'vite.config.ts (注入 tailwindcss 插件)',
      ],
      dependencies: ['tailwindcss (^4.1.17)', '@tailwindcss/vite (^4.1.17)'],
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
      dependencies: ['less (^4.4.2)', 'stylelint-config-standard-less (^3.0.1)'],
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
      dependencies: ['sass (^1.94.0)', 'stylelint-config-standard-scss (^16.0.0)'],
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
        '.agents/skills/axios/SKILL.md',
      ],
      modifies: ['package.json (添加 axios 依赖)'],
      dependencies: ['axios (^1.8.4)'],
      notes: '若检测到 UI 库或 Token 模块将自动接入统一提示与鉴权拦截',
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
      dependencies: ['@vitejs/plugin-vue-jsx (^5.1.3)'],
      notes: '安装后可在 .tsx / .jsx 文件中直接编写 Vue 组件',
    },
  },

  // ═══════════════════════════════════════════
  // UI 组件库 (ui-lib:*)
  // ═══════════════════════════════════════════
  'ui-lib:ant-design-vue': {
    name: '🎨 Ant Design Vue',
    description: '企业级后台 UI 组件库及按需引入解析器',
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
        'antdv-next (^1.1.0)',
        '@antdv-next/icons (^1.0.1)',
        '@antdv-next/auto-import-resolver (^1.0.5)',
      ],
      notes: '安装后需执行 pnpm install 安装新依赖',
    },
  },
  'ui-lib:element-plus': {
    name: '🎨 Element Plus',
    description: '面向设计师和开发者的 Vue 3 组件库',
    requires: {
      vueProject: true,
    },
    effects: {
      creates: [],
      modifies: [
        'package.json (添加 element-plus, @element-plus/icons-vue)',
        'vite.config.ts (配置 ElementPlusResolver 自动导入)',
      ],
      dependencies: ['element-plus (^2.11.7)', '@element-plus/icons-vue (^2.3.2)'],
      notes: '安装后需执行 pnpm install 安装新依赖',
    },
  },
  'ui-lib:vant': {
    name: '🎨 Vant',
    description: '轻量、可定制的移动端 Vue 组件库',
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
        'vant (^4.9.21)',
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
        'src/components/Breadcrumb/index.vue (若未存在)',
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
  'ui-comp:vant:layout': {
    name: '📱 Vant - Layout 移动端布局',
    description: '创建带头部与底部导航的移动端布局组件并包裹 App.vue',
    requires: {
      vueProject: true,
      packagesAll: ['vant'],
    },
    effects: {
      creates: ['src/components/Layout/index.vue', '.agents/skills/ui-layout/SKILL.md'],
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
