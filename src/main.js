import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import th from 'element-plus/es/locale/lang/th'
import 'element-plus/dist/index.css'
import './assets/main.css'
import App from './App.vue'
import router from './router'

createApp(App).use(router).use(ElementPlus, { locale: th }).mount('#app')
