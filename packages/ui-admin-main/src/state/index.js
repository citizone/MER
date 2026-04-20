import { createStore } from 'vuex'
import baseModules from './modules'

/**
 * Tạo Vuex store với khả năng merge các modules riêng của app
 * @param {Object} appModules - Các modules riêng của app (ví dụ: auth, authfack)
 * @returns {Store} Vuex store instance
 */
export function createAdminStore(appModules = {}) {
  return createStore({
    modules: {
      ...baseModules,
      ...appModules
    },
    strict: process.env.NODE_ENV !== 'production',
  })
}

export { default as baseModules } from './modules'
export * from './helpers'
