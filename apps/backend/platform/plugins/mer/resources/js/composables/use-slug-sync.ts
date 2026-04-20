import { computed, ref, watch } from 'vue'

export interface UseSlugSyncOptions {
    source: () => string
    slug: () => string
    setSlug: (value: string) => void
}

export function slugifyAscii(value: string): string {
    return String(value || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
}

export function useSlugSync(options: UseSlugSyncOptions) {
    const manualOverride = ref(false)
    const internalSync = ref(false)

    const autoSlug = (): string => slugifyAscii(options.source())

    const syncAutoSlug = (): void => {
        if (manualOverride.value) {
            return
        }

        internalSync.value = true
        options.setSlug(autoSlug())
        internalSync.value = false
    }

    watch(
        () => options.source(),
        () => {
            syncAutoSlug()
        },
        { immediate: true }
    )

    watch(
        () => options.slug(),
        (value) => {
            if (internalSync.value) {
                return
            }

            const normalized = slugifyAscii(String(value || '').trim())
            manualOverride.value = normalized !== '' && normalized !== autoSlug()
        },
        { immediate: true }
    )

    const resetAutoMode = (): void => {
        manualOverride.value = false
        syncAutoSlug()
    }

    const setManualMode = (): void => {
        manualOverride.value = true
    }

    return {
        manualOverride,
        autoMode: computed(() => !manualOverride.value),
        resetAutoMode,
        setManualMode,
    }
}
