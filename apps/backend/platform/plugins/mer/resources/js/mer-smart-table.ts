import { computed, ref, watch, type Ref } from 'vue'

export type SortDirection = 'asc' | 'desc'

export type TableAlign = 'start' | 'center' | 'end'

export interface SmartTableColumn {
    key: string
    label: string
    sortable?: boolean
    width?: string
    align?: TableAlign
    visibleByDefault?: boolean
}

interface UseSmartTableOptions<T> {
    columns: SmartTableColumn[]
    rows: Ref<T[]>
    rowId: (row: T) => number
    initialSortBy?: string
    initialSortDirection?: SortDirection
    storageKey?: string
}

interface PersistedSmartTableState {
    sortBy?: string
    sortDirection?: SortDirection
    columnOrder?: string[]
    hiddenColumns?: string[]
}

function readPersistedState(storageKey: string): PersistedSmartTableState {
    if (storageKey === '' || typeof window === 'undefined' || !window.localStorage) {
        return {}
    }

    try {
        const raw = window.localStorage.getItem(storageKey)

        if (!raw) {
            return {}
        }

        const parsed = JSON.parse(raw)

        if (!parsed || typeof parsed !== 'object') {
            return {}
        }

        return parsed as PersistedSmartTableState
    } catch (_error) {
        return {}
    }
}

function persistState(storageKey: string, state: PersistedSmartTableState): void {
    if (storageKey === '' || typeof window === 'undefined' || !window.localStorage) {
        return
    }

    try {
        window.localStorage.setItem(storageKey, JSON.stringify(state))
    } catch (_error) {
        // Ignore localStorage write errors (quota/private mode).
    }
}

function resolveColumnOrder(initialOrder: string[], persistedOrder: unknown): string[] {
    if (!Array.isArray(persistedOrder)) {
        return [...initialOrder]
    }

    const known = new Set(initialOrder)
    const ordered = persistedOrder
        .map((key) => String(key || '').trim())
        .filter((key) => key !== '' && known.has(key))

    const tail = initialOrder.filter((key) => !ordered.includes(key))

    return [...ordered, ...tail]
}

function resolveHiddenColumns(initialOrder: string[], initialHidden: string[], persistedHidden: unknown): string[] {
    if (!Array.isArray(persistedHidden)) {
        return [...initialHidden]
    }

    const known = new Set(initialOrder)

    return persistedHidden
        .map((key) => String(key || '').trim())
        .filter((key) => key !== '' && known.has(key))
}

function normalizeText(value: unknown): string {
    return String(value ?? '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
}

function normalizeSortValue(value: unknown): number | string {
    if (value === null || value === undefined) {
        return ''
    }

    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : 0
    }

    if (value instanceof Date) {
        return value.getTime()
    }

    const raw = String(value).trim()

    if (raw === '') {
        return ''
    }

    const asNumber = Number(raw)

    if (Number.isFinite(asNumber) && /^-?\d+(\.\d+)?$/.test(raw)) {
        return asNumber
    }

    const asDate = new Date(raw)

    if (!Number.isNaN(asDate.getTime())) {
        return asDate.getTime()
    }

    return normalizeText(raw)
}

export function applySmartSearch<T extends Record<string, unknown>>(
    rows: T[],
    query: string,
    fields: string[]
): T[] {
    const normalizedQuery = normalizeText(query).trim()

    if (normalizedQuery === '') {
        return rows
    }

    const terms = normalizedQuery
        .split(/\s+/)
        .map((term) => term.trim())
        .filter((term) => term !== '')

    if (terms.length === 0) {
        return rows
    }

    return rows.filter((row) => {
        const haystack = fields.map((field) => normalizeText(row[field])).join(' ')

        return terms.every((term) => haystack.includes(term))
    })
}

export function sortRowsBy<T extends Record<string, unknown>>(
    rows: T[],
    sortBy: string,
    sortDirection: SortDirection,
    valueResolver?: (row: T, key: string) => unknown
): T[] {
    const key = String(sortBy || '').trim()

    if (key === '') {
        return rows
    }

    const directionFactor = sortDirection === 'asc' ? 1 : -1

    return [...rows].sort((left, right) => {
        const leftValue = normalizeSortValue(valueResolver ? valueResolver(left, key) : left[key])
        const rightValue = normalizeSortValue(valueResolver ? valueResolver(right, key) : right[key])

        if (leftValue === rightValue) {
            return 0
        }

        return (leftValue > rightValue ? 1 : -1) * directionFactor
    })
}

export function useSmartTable<T>(options: UseSmartTableOptions<T>) {
    const initialColumnOrder = options.columns.map((column) => column.key)
    const initialHiddenColumns = options.columns
        .filter((column) => column.visibleByDefault === false)
        .map((column) => column.key)

    const storageKey = String(options.storageKey || '').trim()
    const persistedState = readPersistedState(storageKey)
    const columnKeySet = new Set(options.columns.map((column) => column.key))
    const candidateSortBy = String(persistedState.sortBy || options.initialSortBy || '').trim()
    const initialSortBy = columnKeySet.has(candidateSortBy) || candidateSortBy === '' ? candidateSortBy : ''
    const persistedSortDirection: SortDirection | null =
        persistedState.sortDirection === 'asc' || persistedState.sortDirection === 'desc'
            ? persistedState.sortDirection
            : null

    const sortBy = ref(initialSortBy)
    const sortDirection = ref<SortDirection>(persistedSortDirection || options.initialSortDirection || 'desc')

    const smartQuery = ref('')
    const showAdvancedFilters = ref(false)
    const showColumnManager = ref(false)

    const selectedIds = ref<number[]>([])
    const bulkAction = ref('')
    const bulkValue = ref('')

    const columnOrder = ref<string[]>(resolveColumnOrder(initialColumnOrder, persistedState.columnOrder))
    const hiddenColumns = ref<string[]>(resolveHiddenColumns(initialColumnOrder, initialHiddenColumns, persistedState.hiddenColumns))

    const columnMap = computed(() => {
        const map = new Map<string, SmartTableColumn>()

        options.columns.forEach((column) => {
            map.set(column.key, column)
        })

        return map
    })

    const visibleColumns = computed(() => {
        return columnOrder.value
            .map((key) => columnMap.value.get(key))
            .filter((column): column is SmartTableColumn => Boolean(column))
            .filter((column) => !hiddenColumns.value.includes(column.key))
    })

    const rowIdsOnPage = computed(() => {
        return options.rows.value
            .map((row) => options.rowId(row))
            .filter((id) => Number.isFinite(id) && id > 0)
    })

    const selectedIdSet = computed(() => new Set(selectedIds.value))

    const allRowsSelected = computed(() => {
        if (rowIdsOnPage.value.length === 0) {
            return false
        }

        return rowIdsOnPage.value.every((id) => selectedIdSet.value.has(id))
    })

    const partiallySelected = computed(() => {
        if (rowIdsOnPage.value.length === 0) {
            return false
        }

        if (allRowsSelected.value) {
            return false
        }

        return rowIdsOnPage.value.some((id) => selectedIdSet.value.has(id))
    })

    watch(
        selectedIds,
        () => {
            const normalized = [...new Set(selectedIds.value)].filter((id) => Number.isFinite(id) && id > 0)
            const unchanged =
                normalized.length === selectedIds.value.length &&
                normalized.every((id, index) => id === selectedIds.value[index])

            if (unchanged) {
                return
            }

            selectedIds.value = normalized
        },
        { immediate: true }
    )

    const setSort = (columnKey: string): void => {
        const key = String(columnKey || '').trim()

        if (key === '') {
            return
        }

        if (sortBy.value === key) {
            sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc'

            return
        }

        sortBy.value = key
        sortDirection.value = 'asc'
    }

    const setAllRowsSelection = (checked: boolean): void => {
        if (!checked) {
            const visibleIdSet = new Set(rowIdsOnPage.value)
            selectedIds.value = selectedIds.value.filter((id) => !visibleIdSet.has(id))

            return
        }

        const merged = new Set([...selectedIds.value, ...rowIdsOnPage.value])
        selectedIds.value = [...merged]
    }

    const setRowSelection = (rowId: number, checked: boolean): void => {
        if (!Number.isFinite(rowId) || rowId <= 0) {
            return
        }

        if (checked) {
            if (!selectedIds.value.includes(rowId)) {
                selectedIds.value = [...selectedIds.value, rowId]
            }

            return
        }

        selectedIds.value = selectedIds.value.filter((id) => id !== rowId)
    }

    const clearSelection = (): void => {
        selectedIds.value = []
    }

    const selectVisibleRows = (): void => {
        const merged = new Set([...selectedIds.value, ...rowIdsOnPage.value])
        selectedIds.value = [...merged]
    }

    const invertVisibleRows = (): void => {
        const selectedSet = new Set(selectedIds.value)
        const next = new Set(selectedIds.value)

        rowIdsOnPage.value.forEach((id) => {
            if (selectedSet.has(id)) {
                next.delete(id)
            } else {
                next.add(id)
            }
        })

        selectedIds.value = [...next]
    }

    const toggleColumn = (columnKey: string): void => {
        const key = String(columnKey || '').trim()

        if (key === '') {
            return
        }

        if (hiddenColumns.value.includes(key)) {
            hiddenColumns.value = hiddenColumns.value.filter((column) => column !== key)

            return
        }

        hiddenColumns.value = [...hiddenColumns.value, key]
    }

    const moveColumn = (columnKey: string, direction: 'up' | 'down'): void => {
        const key = String(columnKey || '').trim()
        const index = columnOrder.value.indexOf(key)

        if (index < 0) {
            return
        }

        const targetIndex = direction === 'up' ? index - 1 : index + 1

        if (targetIndex < 0 || targetIndex >= columnOrder.value.length) {
            return
        }

        const nextOrder = [...columnOrder.value]
        const [item] = nextOrder.splice(index, 1)
        nextOrder.splice(targetIndex, 0, item)
        columnOrder.value = nextOrder
    }

    const resetColumns = (): void => {
        columnOrder.value = [...initialColumnOrder]
        hiddenColumns.value = [...initialHiddenColumns]
    }

    const resetBulkState = (): void => {
        bulkAction.value = ''
        bulkValue.value = ''
    }

    watch(
        [sortBy, sortDirection, columnOrder, hiddenColumns],
        () => {
            persistState(storageKey, {
                sortBy: sortBy.value,
                sortDirection: sortDirection.value,
                columnOrder: [...columnOrder.value],
                hiddenColumns: [...hiddenColumns.value],
            })
        },
        { deep: true }
    )

    return {
        sortBy,
        sortDirection,
        smartQuery,
        showAdvancedFilters,
        showColumnManager,
        selectedIds,
        bulkAction,
        bulkValue,
        columnOrder,
        hiddenColumns,
        visibleColumns,
        allRowsSelected,
        partiallySelected,
        setSort,
        setAllRowsSelection,
        setRowSelection,
        clearSelection,
        selectVisibleRows,
        invertVisibleRows,
        toggleColumn,
        moveColumn,
        resetColumns,
        resetBulkState,
    }
}
