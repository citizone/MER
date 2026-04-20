import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from '@/App.vue'
import router from '@/router'
import { getWorkspaceBoot } from '@/services/http'
import '@/styles.css'

const appNode = document.getElementById('mer-workspace-app')

if (!appNode) {
  throw new Error('MER workspace root node not found')
}

const boot = getWorkspaceBoot()

const app = createApp(App, {
  boot,
})

app.use(createPinia())
app.use(router)
app.mount(appNode)
