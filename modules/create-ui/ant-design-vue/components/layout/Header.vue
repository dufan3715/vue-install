<script setup lang="ts">
import Breadcrumb from '@/components/Breadcrumb/index.vue'
import { LogoutOutlined, UserOutlined } from '@ant-design/icons-vue'
import type { MenuProps } from 'ant-design-vue'
import { h } from 'vue'
import { useRouter } from 'vue-router'

interface Props {
  hideBreadcrumb?: boolean
}

withDefaults(defineProps<Props>(), {
  hideBreadcrumb: false,
})

const router = useRouter()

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
    // 项目装有 Pinia 时走 useUserStore().logout()（清理用户信息并回登录页），
    // 未安装时降级为直接跳转
    try {
      const { useUserStore } = await import('@/stores/useUserStore')
      const userStore = useUserStore()
      await userStore.logout()
    } catch {
      router.replace('/login')
    }
  }
}
</script>

<template>
  <div class="header-content">
    <!-- 面包屑 -->
    <Breadcrumb v-if="!hideBreadcrumb" />

    <!-- 右侧操作区 -->
    <div class="header-actions">
      <!-- i18n:LocaleSwitcher -->

      <!-- theme:ThemeSwitcher -->

      <!-- 用户菜单 -->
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
