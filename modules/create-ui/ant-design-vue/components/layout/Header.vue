<script setup lang="ts">
import Breadcrumb from '@/components/Breadcrumb/index.vue'
import { LogoutOutlined, UserOutlined } from '@ant-design/icons-vue'
import type { MenuProps } from 'ant-design-vue'
import { h } from 'vue'
// #i18n:if
import LocaleSwitcher from '@/components/LocaleSwitcher/index.vue'
// #i18n:end
// #theme:if
import ThemeSwitcher from '@/components/ThemeSwitcher/index.vue'
// #theme:end
// #pinia:if
import { useUserStore } from '@/stores/useUserStore'
// #pinia:else
import { useRouter } from 'vue-router'
// #pinia:end

/**
 * Header 组件属性
 * @description hideBreadcrumb 控制是否隐藏面包屑
 */
interface Props {
  /** 是否隐藏面包屑 */
  hideBreadcrumb?: boolean
}

withDefaults(defineProps<Props>(), {
  hideBreadcrumb: false,
})

// #pinia:if
const userStore = useUserStore()
// #pinia:else
const router = useRouter()
// #pinia:end

/**
 * 用户下拉菜单
 * 仅保留可用的「退出登录」；新增页面后可在此扩展个人中心/设置等菜单项
 */
const userMenuItems: MenuProps['items'] = [
  {
    type: 'divider',
  },
  {
    key: 'logout',
    icon: () => h(LogoutOutlined),
    label: '退出登录',
  },
]

/**
 * 用户菜单点击处理
 */
const handleUserMenuClick: MenuProps['onClick'] = async ({ key }) => {
  if (key === 'logout') {
    // #pinia:if
    await userStore.logout()
    // #pinia:else
    router.replace('/login')
    // #pinia:end
  }
}
</script>

<template>
  <div class="header-content">
    <Breadcrumb v-if="!hideBreadcrumb" />

    <div class="header-actions">
      <!-- #i18n:if -->
      <slot name="locale-switcher">
        <LocaleSwitcher />
      </slot>
      <!-- #i18n:else -->
      <slot name="locale-switcher" />
      <!-- #i18n:end -->

      <!-- #theme:if -->
      <slot name="theme-switcher">
        <ThemeSwitcher />
      </slot>
      <!-- #theme:else -->
      <slot name="theme-switcher" />
      <!-- #theme:end -->

      <a-dropdown>
        <a-button type="text" class="user-btn">
          <a-space size="small">
            <a-avatar :size="28" class="user-avatar">
              <template #icon>
                <UserOutlined />
              </template>
            </a-avatar>
            <span>Admin</span>
          </a-space>
        </a-button>
        <template #overlay>
          <a-menu :items="userMenuItems" @click="handleUserMenuClick" />
        </template>
      </a-dropdown>
    </div>
  </div>
</template>

<style scoped lang="css">
.header-content {
  display: flex;
  align-items: center;
  width: 100%;
  height: 100%;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.user-btn {
  height: 40px;
}

.user-btn,
.user-avatar {
  display: flex;
  justify-content: center;
  align-items: center;
}
</style>
