import { createApp } from 'vue'
import MerDashboard from './components/MerDashboard.vue'
import MerCustomers from './components/MerCustomers.vue'
import MerProductsReports from './components/MerProductsReports.vue'

// Component registry
const components: Record<string, any> = {
  dashboard: MerDashboard,
  customers: MerCustomers,
  'products-reports': MerProductsReports,
}

console.log('[MER Vue] Initializing...')

// Auto-mount Vue components on page load
document.addEventListener('DOMContentLoaded', () => {
  console.log('[MER Vue] DOMContentLoaded fired')
  
  // Find all elements with data-mer-vue-page attribute
  const vuePages = document.querySelectorAll('[data-mer-vue-page]')
  console.log(`[MER Vue] Found ${vuePages.length} Vue page(s)`)
  
  vuePages.forEach((element) => {
    const pageName = element.getAttribute('data-mer-vue-page')
    const configId = element.getAttribute('data-mer-vue-config-id')
    
    console.log(`[MER Vue] Mounting component: ${pageName}`)
    
    if (!pageName || !components[pageName]) {
      console.warn(`[MER Vue] Component "${pageName}" not found`)
      return
    }
    
    // Get config from script tag if exists
    let config = {}
    if (configId) {
      const configElement = document.getElementById(configId)
      if (configElement) {
        try {
          config = JSON.parse(configElement.textContent || '{}')
          console.log(`[MER Vue] Config loaded for ${pageName}:`, config)
        } catch (e) {
          console.error(`[MER Vue] Failed to parse config for ${pageName}:`, e)
        }
      }
    }
    
    // Create and mount Vue app
    const app = createApp(components[pageName], { config })
    app.mount(element)
    console.log(`[MER Vue] Component ${pageName} mounted successfully`)
  })
})
