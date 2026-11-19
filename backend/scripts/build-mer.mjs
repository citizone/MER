import { build } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(
    new URL('../platform/plugins/mer/', import.meta.url),
);

await build({
    configFile: false,
    root,
    publicDir: false,
    plugins: [vue()],
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
        outDir: path.join(root, 'public'),
        emptyOutDir: false,
        cssCodeSplit: false,
        lib: {
            entry: path.join(root, 'resources/js/app.ts'),
            name: 'MerAdmin',
            cssFileName: 'mer-app',
            formats: ['iife'],
            fileName: () => 'js/mer-app.js',
        },
        rollupOptions: {
            output: {
                assetFileNames: (asset) =>
                    asset.names?.some((name) => name.endsWith('.css'))
                        ? 'css/mer-app.css'
                        : 'assets/[name][extname]',
            },
        },
    },
});
