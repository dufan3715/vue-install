import vue from '@vitejs/plugin-vue'
import HtmlAutoReload from 'html-auto-reload/vite'
import path from 'node:path'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { defineConfig, loadEnv } from 'vite'
import vueDevTools from 'vite-plugin-vue-devtools'
import vueJsx from "@vitejs/plugin-vue-jsx";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  const { BASE_URL, VITE_SERVICE_URL, VITE_SERVICE_BASE_URL } = env

  return {
    base: BASE_URL,
    plugins: [
      vue(),
      AutoImport({
        imports: ['vue'],
        resolvers: [],
        dts: true,
        eslintrc: {
          enabled: true,
        },
        dirs: ['src/utils/**', 'src/stores', 'src/hooks'],
      }),
      Components({
        dirs: [],
        resolvers: [],
      }),
      HtmlAutoReload(),
      vueDevTools(),
        vueJsx()
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 9527,
      proxy: {
        [VITE_SERVICE_BASE_URL]: {
          target: VITE_SERVICE_URL,
          changeOrigin: true,
          rewrite: (path) => {
            return path.replace(VITE_SERVICE_BASE_URL, '')
          },
        },
      },
    },
  }
})
