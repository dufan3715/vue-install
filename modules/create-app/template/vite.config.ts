import vue from '@vitejs/plugin-vue'
import HtmlAutoReload from 'html-auto-reload/vite'
// #vueRouter:if
import VueRouter from 'vue-router/vite'
import { VueRouterAutoImports } from 'vue-router/unplugin'
// #vueRouter:end
// #jsx:if
import vueJsx from '@vitejs/plugin-vue-jsx'
// #jsx:end
// #style:if tailwindcss
import tailwindcss from '@tailwindcss/vite'
// #style:end
// #ui:if ant-design-vue
import { AntDesignVueResolver } from 'unplugin-vue-components/resolvers'
// #ui:end
// #ui:if antdv-next
import { AntdvNextResolver } from '@antdv-next/auto-import-resolver'
// #ui:end
// #ui:if antdv-next-mobile
import { AntdvNextMobileResolver } from '@antdv-next/mobile/resolver'
// #ui:end
// #ui:if element-plus
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
// #ui:end
// #ui:if vant
import { VantResolver } from '@vant/auto-import-resolver'
// #ui:end
// #ui:if vant
import pxToViewport from 'postcss-px-to-viewport-8-plugin'
// #ui:end
import path from 'node:path'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { defineConfig, loadEnv } from 'vite'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  const { VITE_SERVICE_URL, VITE_SERVICE_BASE_URL } = env

  return {
    // history 路由必须使用绝对 base，否则多级路径（如 /error/404）会按相对路径解析资源导致白屏
    base: '/',
    plugins: [
      // #vueRouter:if
      VueRouter({
        routesFolder: [{ src: 'src/views' }],
        dts: 'src/router/route-map.d.ts',
        exclude: ['**/components/**'],
      }),
      // #vueRouter:end
      vue(),
      AutoImport({
        imports: [
          'vue',
          // #pinia:if
          'pinia',
          // #pinia:end
          // #i18n:if
          'vue-i18n',
          // #i18n:end
          // #vueRouter:if
          VueRouterAutoImports,
          // #vueRouter:end
        ],
        resolvers: [
          // #ui:if element-plus
          // #style:if tailwindcss
          ElementPlusResolver({ importStyle: false }),
          // #style:else
          ElementPlusResolver(),
          // #style:end
          // #ui:end
          // #ui:if vant
          // #style:if tailwindcss
          VantResolver({ importStyle: false }),
          // #style:else
          VantResolver(),
          // #style:end
          // #ui:end
        ],
        dts: true,
        eslintrc: {
          enabled: true,
        },
        dirs: ['src/utils/**', 'src/stores', 'src/hooks'],
      }),
      Components({
        dirs: [],
        resolvers: [
          // #ui:if ant-design-vue
          AntDesignVueResolver({ importStyle: false }),
          // #ui:end
          // #ui:if antdv-next
          AntdvNextResolver(),
          // #ui:end
          // #ui:if antdv-next-mobile
          AntdvNextMobileResolver(),
          // #ui:end
          // #ui:if element-plus
          // #style:if tailwindcss
          ElementPlusResolver({ importStyle: false }),
          // #style:elseif sass
          ElementPlusResolver({ importStyle: 'sass' }),
          // #style:else
          ElementPlusResolver(),
          // #style:end
          // #ui:end
          // #ui:if vant
          // #style:if tailwindcss
          VantResolver({ importStyle: false }),
          // #style:else
          VantResolver(),
          // #style:end
          // #ui:end
        ],
      }),
      HtmlAutoReload(),
      vueDevTools(),
      // #jsx:if
      vueJsx(),
      // #jsx:end
      // #style:if tailwindcss
      tailwindcss(),
      // #style:end
    ],
    // #ui:if vant
    css: {
      postcss: {
        plugins: [pxToViewport({ mediaQuery: true, viewportWidth: 375 })],
      },
    },
    // #ui:end
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'src'),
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
