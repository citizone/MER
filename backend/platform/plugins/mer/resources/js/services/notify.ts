import type { App as VueApp } from 'vue';

declare global {
    interface Window {
        Botble?: {
            showSuccess?: (msg: string) => void;
            showError?: (msg: string) => void;
        };
        merApp?: VueApp;
    }
}

function showToast(msg: string, type: 'success' | 'error'): void {
    const el = document.createElement('div');
    const bg = type === 'success' ? '#166534' : '#7f1d1d';
    el.style.cssText = `position:fixed;bottom:20px;right:20px;z-index:99999;background:${bg};color:#fff;padding:12px 18px;border-radius:8px;font-size:14px;font-family:system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,0.4);max-width:420px;word-break:break-word;transition:opacity 0.4s;`;
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 400); }, 3500);
}

export function notifySuccess(msg: string): void {
    if (typeof window.Botble?.showSuccess === 'function') {
        window.Botble.showSuccess(msg);
    } else {
        showToast(msg, 'success');
    }
}

export function notifyError(msg: string): void {
    if (typeof window.Botble?.showError === 'function') {
        window.Botble.showError(msg);
    } else {
        showToast(msg, 'error');
    }
}
