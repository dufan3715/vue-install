<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import Footer from './Footer.vue'
import Header from './Header.vue'

const route = useRoute()
const router = useRouter()

const isRouterReady = ref(false)
router.isReady().then(() => {
  isRouterReady.value = true
})

const layoutConfig = computed(() => {
  const { layout } = route.meta
  // 对象形态下省略的区块默认显示；false 字面量表示整体隐藏
  const layoutObj = typeof layout === 'object' ? layout : undefined
  return {
    hideAll: layout === false,
    header: layoutObj?.header !== false,
    footer: layoutObj?.footer !== false,
  }
})

const headerRef = ref<HTMLElement>()
const footerRef = ref<HTMLElement>()
const headerHeight = ref(0)
const footerHeight = ref(0)

let observer: ResizeObserver

onMounted(() => {
  observer = new ResizeObserver((entries) => {
    // contentRect 为布局后尺寸，读取不触发强制回流
    for (const entry of entries) {
      if (entry.target === headerRef.value) {
        headerHeight.value = entry.contentRect.height
      } else if (entry.target === footerRef.value) {
        footerHeight.value = entry.contentRect.height
      }
    }
  })

  // immediate: router.isReady() 先于挂载 resolve 时（SPA 首次进入的常见时序），
  // 已就位的 header/footer 元素同样会被观察
  watch(
    headerRef,
    (
      el: HTMLElement | undefined,
      _: HTMLElement | undefined,
      onCleanup: (fn: () => void) => void,
    ) => {
      if (el) {
        observer.observe(el)
        headerHeight.value = el.offsetHeight
        onCleanup(() => observer.unobserve(el))
      } else {
        headerHeight.value = 0
      }
    },
    { immediate: true },
  )

  watch(
    footerRef,
    (
      el: HTMLElement | undefined,
      _: HTMLElement | undefined,
      onCleanup: (fn: () => void) => void,
    ) => {
      if (el) {
        observer.observe(el)
        footerHeight.value = el.offsetHeight
        onCleanup(() => observer.unobserve(el))
      } else {
        footerHeight.value = 0
      }
    },
    { immediate: true },
  )
})

onUnmounted(() => observer?.disconnect())

const contentStyle = computed(() => ({
  minHeight: `calc(100dvh - ${layoutConfig.value.header ? headerHeight.value : 0}px - ${layoutConfig.value.footer ? footerHeight.value : 0}px)`,
}))
</script>

<template>
  <template v-if="layoutConfig.hideAll">
    <slot />
  </template>

  <template v-else>
    <div class="layout">
      <!-- 顶部 header -->
      <header ref="headerRef" v-if="isRouterReady && layoutConfig.header" layout-header>
        <slot name="header">
          <Header />
        </slot>
      </header>

      <!-- 内容区域 -->
      <section layout-content :style="contentStyle">
        <slot />
      </section>

      <!-- 底部 footer -->
      <footer ref="footerRef" v-if="isRouterReady && layoutConfig.footer" layout-footer>
        <slot name="footer">
          <Footer />
        </slot>
      </footer>
    </div>
  </template>
</template>

<style scoped lang="css">
.layout {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;

  section {
    flex: 1;
    min-height: 0;
    overflow: hidden scroll;
    position: relative;
  }

  section > :first-child {
    min-height: 100%;
  }
}
</style>
