import { ref, computed } from 'vue';

export interface MerLocaleOption {
    code: string;
    name: string;
    dir?: 'ltr' | 'rtl';
}

const locale = ref<string>('vi');
const locales = ref<MerLocaleOption[]>([]);
const translations = ref<Record<string, string>>({});
const lowercase = ref<Record<string, string>>({});

/**
 * Register the available locales discovered on the server (resources/lang/*.json).
 * New locale files are picked up automatically, no front-end change required.
 */
export function setLocales(list: MerLocaleOption[] = []): void {
    locales.value = Array.isArray(list) ? list : [];
}

export function setTranslations(dict: Record<string, string> = {}, currentLocale = 'vi'): void {
    if (dict && typeof dict === 'object') {
        const next: Record<string, string> = {};
        const lower: Record<string, string> = {};
        for (const [key, value] of Object.entries(dict)) {
            if (typeof value !== 'string' && typeof value !== 'number') continue;
            const text = String(value);
            next[key] = text;
            const lowerKey = key.toLowerCase();
            if (lower[lowerKey] === undefined) lower[lowerKey] = text;
        }
        translations.value = next;
        lowercase.value = lower;
    }
    if (currentLocale) {
        locale.value = currentLocale;
    }
}

/** Strip the Laravel namespace / plugin prefixes so `mer.x`, `plugins/mer::mer.x` and `x` collide. */
export function normalizeKey(key: string): string {
    return key.replace(/^plugins\/mer::mer\./i, '').replace(/^mer\./i, '').trim();
}

export function t(key: string, fallback?: string): string {
    if (!key) return '';

    if (translations.value[key] !== undefined) {
        return translations.value[key];
    }

    const lowerKey = key.toLowerCase();
    if (lowercase.value[lowerKey] !== undefined) {
        return lowercase.value[lowerKey];
    }

    const clean = normalizeKey(key);
    if (translations.value[clean] !== undefined) {
        return translations.value[clean];
    }
    if (lowercase.value[clean.toLowerCase()] !== undefined) {
        return lowercase.value[clean.toLowerCase()];
    }

    return fallback !== undefined ? fallback : key;
}

export function useMerI18n() {
    return {
        t,
        locale: computed(() => locale.value),
        locales: computed(() => locales.value),
        translations: computed(() => translations.value),
        setTranslations,
        setLocales,
    };
}
