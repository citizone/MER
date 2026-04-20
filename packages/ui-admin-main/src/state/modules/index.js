// Register each file as a corresponding Vuex module. Module nesting
// will mirror [sub-]directory hierarchy and modules are namespaced
// as the camelCase equivalent of their file name.

import camelCase from 'lodash/camelCase'

const storeData = { modules: {} }

// Use Vite's import.meta.glob instead of require.context
const modules = import.meta.glob('./**/*.js', { eager: true })

// For every Vuex module...
Object.keys(modules).forEach((fileName) => {
  // Skip this file and unit test files
  if (fileName === './index.js' || fileName.includes('.unit.')) return

  const moduleDefinition = modules[fileName].default || modules[fileName]

  // Get the module path as an array.
  const modulePath = fileName
    // Remove the "./" from the beginning.
    .replace(/^\.\//, '')
    // Remove the file extension from the end.
    .replace(/\.\w+$/, '')
    // Split nested modules into an array path.
    .split(/\//)
    // camelCase all module namespaces and names.
    .map(camelCase)

  // Get the modules object for the current path.
  const { modules: moduleObj } = getNamespace(storeData, modulePath)

  // Add the module to our modules object.
  moduleObj[modulePath.pop()] = {
    // Modules are namespaced by default.
    namespaced: true,
    ...moduleDefinition,
  }
})

// Recursively get the namespace of a Vuex module, even if nested.
function getNamespace(subtree, path) {
  if (path.length === 1) return subtree

  const namespace = path.shift()
  subtree.modules[namespace] = {
    modules: {},
    namespaced: true,
    ...subtree.modules[namespace],
  }
  return getNamespace(subtree.modules[namespace], path)
}

export default storeData.modules
