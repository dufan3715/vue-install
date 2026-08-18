/**
 * @file vue-i18n 类型声明扩展
 * @description
 * 扩展 vue-i18n 的 DefineLocaleMessage 接口，实现基于中文语言包（zh-CN）schema 的全局 t() 键名智能提示与类型检查。
 */

import 'vue-i18n'

import type { LocaleMessageType } from './index'

declare module 'vue-i18n' {
  export interface DefineLocaleMessage extends LocaleMessageType {}
}
