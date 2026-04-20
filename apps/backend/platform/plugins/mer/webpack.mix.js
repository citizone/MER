const mix = require('laravel-mix')
const path = require('path')

const directory = path.basename(path.resolve(__dirname))
const source = `platform/plugins/${directory}`
const dist = `public/vendor/core/plugins/${directory}`

mix.ts(`${source}/resources/js/mer-admin-vue.ts`, `${dist}/js`)

mix.webpackConfig({
    resolve: {
        alias: {
            vue: 'vue/dist/vue.esm-bundler.js',
        },
    },
})

if (mix.inProduction()) {
    mix.copy(`${dist}/js/mer-admin-vue.js`, `${source}/public/js`)
}
