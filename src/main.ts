import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { useLetterStore } from '@/stores/letterStore'
import App from './App.vue'
import router from './router'

// 方案 B 样式基建：令牌 -> 重置 -> 纸面材质与通用控件
import '@/assets/styles/variables.scss'
import '@/assets/styles/reset.scss'
import '@/assets/styles/paper.scss'

const app = createApp(App)

app.use(createPinia())
useLetterStore()
app.use(router)

app.mount('#app')
