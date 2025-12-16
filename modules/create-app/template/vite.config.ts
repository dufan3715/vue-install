import vue from '@vitejs/plugin-vue'
import HtmlAutoReload from 'html-auto-reload/vite'
import path from 'node:path'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { defineConfig } from 'vite'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    AutoImport({
      imports: ['vue'],
      resolvers: [],
      dts: true,
      eslintrc: {
        enabled: true,
      },
    }),
    Components({
      dirs: [],
      resolvers: [],
    }),
    HtmlAutoReload(),
    vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    host: '0.0.0.0',
  },
})
