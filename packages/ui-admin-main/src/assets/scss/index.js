/**
 * SCSS Module Exports
 * Import only the styles you need in your app
 * This allows for better tree-shaking and smaller bundle sizes
 */

// ===== CORE STYLES (Import these in your main.js) =====
// These are typically needed for all apps

export const coreStyles = {
  // Base configuration
  config: './config',

  // Core structure
  structure: './structure',

  // Icon fonts
  icons: './icons.scss',

  // Fonts
  fonts: './fonts',
}

// ===== COMPONENT STYLES (Import individually as needed) =====
export const componentStyles = {
  // Common components
  components: './components',

  // Plugins (import only what you use)
  plugins: './plugins',
}

// ===== PAGE-SPECIFIC STYLES (Import only for pages you use) =====
export const pageStyles = {
  // Page-specific styles
  pages: './pages',

  // RTL support (only if needed)
  rtl: './rtl',
}

// ===== UTILITY =====
export const utilityStyles = {
  // Mermaid diagrams
  mermaid: './mermaid.min.css',
}

/**
 * Example usage in your app:
 *
 * // In main.js - import only core styles:
 * import '@senci/ui-admin-main/assets/scss/config';
 * import '@senci/ui-admin-main/assets/scss/structure';
 * import '@senci/ui-admin-main/assets/scss/icons.scss';
 *
 * // In specific components - import as needed:
 * import '@senci/ui-admin-main/assets/scss/plugins/_datatables.scss';
 * import '@senci/ui-admin-main/assets/scss/pages/_authentication.scss';
 */

// Export individual plugin styles (for fine-grained imports)
export const plugins = {
  datatables: './plugins/_datatables.scss',
  calendar: './plugins/_calendar.scss',
  toastify: './plugins/_toastify.scss',
  sweetalert: './plugins/_sweetalert2.scss',
  // Add more as needed
}

// Export individual page styles
export const pages = {
  authentication: './pages/_authentication.scss',
  dashboard: './pages/_dashboard.scss',
  email: './pages/_email.scss',
  // Add more as needed
}
