import { createApp } from 'vue'

// #pinia:if
import { createPinia } from 'pinia'
// #pinia:end
// #vueRouter:if
import router from './router'
// #vueRouter:end
// #i18n:if
import i18n from './i18n'
// #i18n:end
// #theme:if
import theme from './theme'
// #theme:end

import App from './App.vue'

import './assets/styles/main.css'

const app = createApp(App)
// #vueRouter:if
app.use(router)
// #vueRouter:end
// #pinia:if
app.use(createPinia())
// #pinia:end
// #i18n:if
app.use(i18n)
// #i18n:end
// #theme:if
app.use(theme)
// #theme:end
app.mount('#app')
