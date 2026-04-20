import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import MerDashboard from './components/MerDashboard.vue'
import MerCustomers from './components/MerCustomers.vue'

const routes = [
  { path: '/mer', redirect: '/mer/dashboard' },
  { path: '/mer/dashboard', component: MerDashboard },
  { path: '/mer/customers', component: MerCustomers },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

const app = createApp({
  template: '<router-view />',
})

app.use(router)
app.mount('#mer-app')
