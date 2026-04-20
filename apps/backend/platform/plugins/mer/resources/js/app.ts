import { createApp } from 'vue'
import MerDashboard from './components/MerDashboard.vue'
import MerCustomers from './components/MerCustomers.vue'

// Component registry
const components: Record<string, any> = {
  dashboard: MerDashboard,
  customers: MerCustomers,
}

// Auto-mount Vue components on page load
document.addEventListener('DOMContentLoaded', () => {
  // Find all elements with data-mer-vue-page attribute
  const vuePages = document.querySelectorAll('[data-mer-vue-page]')
  
  vuePages.forEach((element) => {
    const pageName = element.getAttribute('data-mer-vue-page')
    const configId = element.getAttribute('data-mer-vue-config-id')
    
    if (!pageName || !components[pageName]) {
      console.warn(`MER Vue component "${pageName}" not found`)
      return
    }
    
    // Get config from script tag if exists
    let config = {}
    if (configId) {
      const configElement = document.getElementById(configId)
      if (configElement) {
        try {
          config = JSON.parse(configElement.textContent || '{}')
        } catch (e) {
          console.error(`Failed to parse config for ${pageName}:`, e)
        }
      }
    }
    
    // Create and mount Vue app
    const app = createApp(components[pageName], { config })
    app.mount(element)
  })
})
