import 'vue-i18n'

import type { LocaleMessageType } from './index'

declare module 'vue-i18n' {
  export interface DefineLocaleMessage extends LocaleMessageType {}
}

