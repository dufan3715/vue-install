<script setup lang="ts">
// #vueRouter:if
import useKeepAlive from '@/hooks/useKeepAlive'
// #vueRouter:end

// #pro:if
// #ui:if ant-design-vue
import { ProComponentProvider } from '@qin-ui/antd-vue-pro'
// #ui:end
// #ui:if antdv-next
import { ProComponentProvider } from '@qin-ui/antdv-next-pro'
// #ui:end
// #ui:if antdv-next-mobile
import { ProComponentProvider } from '@qin-ui/antdv-next-mobile-pro'
// #ui:end
// #ui:if element-plus
import { ProComponentProvider } from '@qin-ui/element-plus-pro'
// #ui:end
// #ui:if vant
import { ProComponentProvider } from '@qin-ui/vant-pro'
// #ui:end
// #pro:end

// #antd:if
import { theme } from 'ant-design-vue'
import zhCN from 'ant-design-vue/es/locale/zh_CN'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
// #i18n:if
import enUS from 'ant-design-vue/es/locale/en_US'
import zhTW from 'ant-design-vue/es/locale/zh_TW'
import { useI18n } from 'vue-i18n'
import { ref, watchEffect } from 'vue'
// #i18n:else
// #theme:unless
import { ref } from 'vue'
// #theme:end
// #i18n:end
// #theme:if
import { useTheme } from '@/theme'
// #theme:end
// #antd:end

// #vueRouter:if
const { include } = useKeepAlive()
// #vueRouter:end

// #antd:if
dayjs.locale('zh-cn')

// #i18n:if
const { locale } = useI18n()

const antdLocaleMap: Record<string, typeof zhCN> = {
  'zh-CN': zhCN,
  'zh-TW': zhTW,
  'en-US': enUS,
}
const antdLocale = ref(zhCN)

const dayjsLocaleMap: Record<string, string> = {
  'zh-CN': 'zh-cn',
  'zh-TW': 'zh-tw',
  'en-US': 'en',
}
watchEffect(() => {
  antdLocale.value = antdLocaleMap[locale.value] ?? zhCN
  dayjs.locale(dayjsLocaleMap[locale.value] ?? 'zh-cn')
})
// #i18n:else
const antdLocale = zhCN
// #i18n:end

// #theme:if
const currentTheme = useTheme().theme
// #theme:else
const currentTheme = ref<'light' | 'dark'>('light')
// #theme:end

const { darkAlgorithm, defaultAlgorithm } = theme
// #antd:end
</script>

<template>
  <!-- #antd:if -->
  <a-config-provider
    :locale="antdLocale"
    :theme="{ algorithm: currentTheme === 'dark' ? darkAlgorithm : defaultAlgorithm }"
  >
    <!-- #antd:end -->
    <!-- #pro:if -->
    <ProComponentProvider>
      <!-- #pro:end -->
      <!-- #vueRouter:if -->
      <router-view v-slot="{ Component }">
        <keep-alive :include="include">
          <component :is="Component" />
        </keep-alive>
      </router-view>
      <!-- #vueRouter:else -->
      <h1>Hello World</h1>
      <!-- #vueRouter:end -->
      <!-- #pro:if -->
    </ProComponentProvider>
    <!-- #pro:end -->
    <!-- #antd:if -->
  </a-config-provider>
  <!-- #antd:end -->
</template>
