import { createApp, type App as VueApp } from 'vue';
import MerShell from './components/MerShell.vue';
import type { MerPagePayload } from './types/mer-admin';
import { setLocales, setTranslations, t } from './services/i18n';

declare global {
    interface Window {
        merApp?: VueApp;
    }
}

export function readMerPagePayload(): MerPagePayload {
    const el = document.getElementById('mer-page-payload');
    if (!el?.textContent) {
        throw new Error('[MER] Missing #mer-page-payload bootstrap JSON.');
    }
    return JSON.parse(el.textContent) as MerPagePayload;
}

function initMerApp(): void {
    const rootEl = document.getElementById('mer-vue-root');
    if (!rootEl) {
        return;
    }

    try {
        const payload = readMerPagePayload();
        if (payload.meta?.trans) {
            setTranslations(payload.meta.trans, payload.meta.locale || 'vi');
        }
        if (payload.meta?.locales) {
            setLocales(payload.meta.locales);
        }

        const app = createApp(MerShell, { payload });

        app.config.globalProperties.$t = t;
        app.config.globalProperties.t = t;
        app.provide('t', t);

        app.config.errorHandler = (err, _instance, info) => {
            console.error('[MER Vue Error]:', err, info);
            // Show error in DOM so it's visible even without DevTools open
            const msg = err instanceof Error ? err.message : String(err);
            const banner = document.createElement('div');
            banner.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:9999;background:#7f1d1d;color:#fff;padding:12px 20px;font-family:monospace;font-size:13px;word-break:break-word;';
            banner.textContent = `[MER Vue Error] ${msg} (${info})`;
            document.body.prepend(banner);
        };

        app.mount(rootEl);
        window.merApp = app;
    } catch (e) {
        console.error('[MER Init Error]:', e);
        rootEl.innerHTML = `
            <div class="alert alert-danger m-4 p-4 shadow-sm" role="alert">
                <h4 class="alert-title mb-2"><i class="ti ti-alert-triangle me-2"></i>Lỗi khởi chạy giao diện Vue Engine</h4>
                <p class="text-secondary mb-3">${e instanceof Error ? e.message : String(e)}</p>
                <button type="button" class="btn btn-sm btn-danger" onclick="window.location.reload()">
                    <i class="ti ti-refresh me-1"></i>Tải lại trang
                </button>
            </div>
        `;
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMerApp);
} else {
    initMerApp();
}
