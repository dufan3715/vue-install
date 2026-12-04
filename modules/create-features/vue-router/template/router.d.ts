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
     * 菜单排序权重（升序，默认 999）
     */
    order?: number
    /**
     * 布局配置
     *
     * - 不设置（undefined）：布局完整显示（默认）
     * - `false`：隐藏整个布局（header & sider & breadcrumb & footer）
     * - 对象形式：按区块控制，省略的区块默认显示，置 `false` 的区块隐藏
     */
    layout?:
      | false
      | {
          /**
           * 隐藏顶部 header
           */
          header?: false
          /**
           * 隐藏侧边栏 sider
           */
          sider?: false
          /**
           * 隐藏面包屑 breadcrumb
           */
          breadcrumb?: false
          /**
           * 隐藏底部 footer
           */
          footer?: false
        }
    /**
     * 是否需要登录token鉴权
     */
    authRequired?: boolean
  }
}
