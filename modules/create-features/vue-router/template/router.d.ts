import 'vue-router'
import { RouteLocationNormalizedLoaded } from 'vue-router'

declare module 'vue-router' {
  interface RouteMeta {
    /**
     * 页面图标
     */
    icon?: string
    /**
     * 页面图标激活状态
     */
    iconActive?: string
    /**
     * 页面标题
     */
    title?: string
    /**
     * 是否在菜单中隐藏
     */
    hideInMenu?: boolean
    /**
     * 隐藏布局（header & side & breadcrumb & footer）
     */
    hideLayout?: boolean
    /**
     * 隐藏header
     */
    hideLayoutHeader?: boolean
    /**
     * 隐藏sider
     */
    hideLayoutSider?: boolean
    /**
     * 隐藏面板屑
     */
    hideLayoutBreadcrumb?: boolean
    /**
     * 隐藏footer
     */
    hideLayoutFooter?: boolean
    /**
     * 是否需要登录token鉴权
     */
    authRequired?: boolean
    /**
     * from
     */
    from?: Pick<RouteLocationNormalizedLoaded, 'fullPath' | 'name' | 'path' | 'query' | 'params'>
  }
}
