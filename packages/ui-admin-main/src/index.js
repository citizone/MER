// ===== CORE EXPORTS (Most commonly used) =====

// Export state management
export { createAdminStore, baseModules } from './state/index.js'
export * from './state/helpers.js'

// Export helpers
export * from './helpers/authservice/auth-header.js'
export * from './helpers/authservice/user.service.js'

// ===== LAZY LOADABLE COMPONENTS =====
// Use dynamic imports for better code splitting
// Example: const { MainLayout } = await import('@senci/ui-admin-main')

// Export layouts
export { default as MainLayout } from './layouts/main.vue'
export { default as HorizontalLayout } from './layouts/horizontal.vue'
export { default as VerticalLayout } from './layouts/vertical.vue'
export { default as TwoColumnLayout } from './layouts/twocolumn.vue'

// Export components
export { default as PageHeader } from './components/page-header.vue'
export { default as Footer } from './components/footer.vue'
export { default as RightBar } from './components/right-bar.vue'

// Export widgets
export { default as DropZone } from './components/widgets/dropZone.vue'
export { default as NftDropZone } from './components/widgets/nftdropZone.vue'
export { default as Lottie } from './components/widgets/lottie.vue'
export { default as ServerSideTable } from './components/widgets/server-side-table.vue'

// ===== OPTIONAL EXPORTS (Import only when needed) =====
// Don't use export * to allow tree-shaking

// Optional: Fake backend (dev only)
export { default as fakeBackend } from './helpers/fake-backend.js'
