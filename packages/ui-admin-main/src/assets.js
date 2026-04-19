/**
 * Asset paths for dynamic imports
 * This file provides paths to assets without bundling them
 * Apps can import only what they need
 */

// ===== HELPER FUNCTIONS =====

/**
 * Get crypto icon path dynamically
 * @param {string} name - Crypto name (e.g., 'btc', 'eth')
 * @returns {string} Path to the crypto icon
 */
export function getCryptoIcon(name) {
  return new URL(`./assets/images/svg/crypto-icons/${name.toLowerCase()}.svg`, import.meta.url).href
}

/**
 * Get flag icon path dynamically
 * @param {string} code - Country code (e.g., 'us', 'vn')
 * @returns {string} Path to the flag icon
 */
export function getFlagIcon(code) {
  return new URL(`./assets/images/flags/${code.toLowerCase()}.svg`, import.meta.url).href
}

/**
 * Get NFT image path dynamically
 * @param {string} filename - Image filename
 * @returns {string} Path to the NFT image
 */
export function getNftImage(filename) {
  return new URL(`./assets/images/nft/${filename}`, import.meta.url).href
}

/**
 * Get user avatar path dynamically
 * @param {string} filename - Avatar filename
 * @returns {string} Path to the avatar
 */
export function getUserAvatar(filename) {
  return new URL(`./assets/images/users/${filename}`, import.meta.url).href
}

/**
 * Get product image path dynamically
 * @param {string} filename - Product image filename
 * @returns {string} Path to the product image
 */
export function getProductImage(filename) {
  return new URL(`./assets/images/products/${filename}`, import.meta.url).href
}

// ===== DIRECT ASSET PATHS (Use these for commonly used assets) =====

// These can be tree-shaken if not imported
export const COMMON_IMAGES = {
  logo: () => new URL('./assets/images/logo.svg', import.meta.url).href,
  logoDark: () => new URL('./assets/images/logo-dark.svg', import.meta.url).href,
  logoSm: () => new URL('./assets/images/logo-sm.svg', import.meta.url).href,
  error: () => new URL('./assets/images/error.svg', import.meta.url).href,
  success: () => new URL('./assets/images/success.svg', import.meta.url).href,
  profileBg: () => new URL('./assets/images/profile-bg.jpg', import.meta.url).href,
}

// ===== SCSS IMPORTS (import individually as needed) =====

// Main app styles
export const STYLES = {
  // Import these in your app's main.js
  app: '@senci/ui-admin-main/assets/scss/app.scss',
  bootstrap: '@senci/ui-admin-main/assets/scss/bootstrap.scss',
  icons: '@senci/ui-admin-main/assets/scss/icons.scss',
  config: '@senci/ui-admin-main/assets/scss/config.scss',
}

/**
 * Example usage in apps:
 *
 * // In your component:
 * import { getCryptoIcon } from '@senci/ui-admin-main/assets'
 * const btcIcon = getCryptoIcon('btc')
 *
 * // Or for common images:
 * import { COMMON_IMAGES } from '@senci/ui-admin-main/assets'
 * const logo = COMMON_IMAGES.logo()
 *
 * // In your main.js for styles:
 * import '@senci/ui-admin-main/assets/scss/app.scss'
 */
