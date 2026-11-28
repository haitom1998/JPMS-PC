import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { useAppStore } from './stores/app'
import router from './router'
import './style.css'
import './ui-sync.css'

const app=createApp(App)
const pinia=createPinia()
app.use(pinia)
async function start() { await useAppStore(pinia).initializeRemote(); app.use(router).mount('#app') }
void start()
