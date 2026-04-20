const mix = require('laravel-mix')
const path = require('path')
const fs = require('fs')

const directory = path.basename(path.resolve(__dirname))
const source = `platform/plugins/${directory}`
const dist = `public/vendor/core/plugins/${directory}`
const legacyEntry = `${source}/resources/js/mer-admin-vue.ts`

if (fs.existsSync(path.join(__dirname, 'resources/js/mer-admin-vue.ts'))) {
    mix.ts(legacyEntry, `${dist}/js`)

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
}
