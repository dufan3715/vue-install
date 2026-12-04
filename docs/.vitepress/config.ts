import { defineConfig } from 'vitepress'

// GitHub Pages: https://dufan3715.github.io/vue-install/
// 本地开发也使用相同 base，保证构建产物与线上路径一致。
const base = process.env.DOCS_BASE || '/vue-install/'

export default defineConfig({
  base,
  lang: 'zh-CN',
  title: 'Vue Install',
  description: 'Vue 3 + TypeScript + Vite 项目初始化脚手架',
  head: [['link', { rel: 'icon', href: `${base}logo.svg` }]],
  markdown: {
    theme: 'github-dark',
  },
  themeConfig: {
    logo: '/logo.svg',
    search: {
      provider: 'local',
    },
    nav: [
      { text: '指南', link: '/guide/getting-started' },
      { text: '功能说明', link: '/guide/features' },
      { text: '常见问题', link: '/guide/faq' },
      {
        text: 'ProComponents',
        link: 'https://dufan3715.github.io/pro-components/',
        target: '_blank',
      },
    ],
    sidebar: {
      '/guide/': [
        {
          text: '文档',
          items: [
            { text: '快速开始', link: '/guide/getting-started' },
            { text: '功能说明', link: '/guide/features' },
            { text: '常见问题', link: '/guide/faq' },
          ],
        },
      ],
    },
    socialLinks: [{ icon: 'github', link: 'https://github.com/dufan3715/vue-install' }],
    editLink: {
      pattern: 'https://github.com/dufan3715/vue-install/edit/main/docs/:path',
      text: '在 GitHub 编辑此页',
    },
    footer: {
      message: 'Vue 3 + Vite + TypeScript 项目脚手架',
      copyright: 'MIT Licensed',
    },
    outline: {
      level: [2, 3],
      label: '本页目录',
    },
    docFooter: {
      prev: '上一页',
      next: '下一页',
    },
    darkModeSwitchLabel: '主题',
    sidebarMenuLabel: '目录',
    returnToTopLabel: '回到顶部',
  },
})
