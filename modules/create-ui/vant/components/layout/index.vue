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
  const { hideLayout, hideLayoutFooter, hideLayoutHeader } = route.meta
  return {
    hideLayout,
    hideLayoutFooter,
    hideLayoutHeader,
  }
})

const headerRef = ref<HTMLElement>()
const footerRef = ref<HTMLElement>()
const headerHeight = ref(0)
const footerHeight = ref(0)

let observer: ResizeObserver

onMounted(() => {
  observer = new ResizeObserver(() => {
    headerHeight.value = headerRef.value?.offsetHeight ?? 0
    footerHeight.value = footerRef.value?.offsetHeight ?? 0
  })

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
  )
})

onUnmounted(() => observer?.disconnect())

const contentStyle = computed(() => ({
  minHeight: `calc(100dvh - ${layoutConfig.hideLayoutHeader ? 0 : headerHeight.value}px - ${layoutConfig.hideLayoutFooter ? 0 : footerHeight.value}px)`,
}))
</script>

<template>
  <template v-if="layoutConfig.hideLayout">
    <slot />
  </template>

  <template v-else>
    <div class="layout">
      <!-- 顶部 header -->
      <header ref="headerRef" v-if="isRouterReady && !layoutConfig.hideLayoutHeader" layout-header>
        <slot name="header">
          <Header />
        </slot>
      </header>

      <!-- 内容区域 -->
      <section layout-content :style="contentStyle">
        <slot />
      </section>

      <!-- 底部 footer -->
      <footer ref="footerRef" v-if="isRouterReady && !layoutConfig.hideLayoutFooter" layout-footer>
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
