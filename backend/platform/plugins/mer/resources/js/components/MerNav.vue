<template>
    <nav class="mer-workspace-nav" :aria-label="t('workspace_navigation')">
        <div class="mer-workspace-top">
            <div>
                <span class="mer-workspace-eyebrow">MER-CMS</span
                ><strong>{{ t('workspace_title') }}</strong>
            </div>
            <div class="mer-workspace-actions">
                <button
                    type="button"
                    class="mer-search-trigger"
                    :aria-label="t('workspace_search')"
                    @click="openSearch"
                >
                    <i class="ti ti-search" aria-hidden="true"></i
                    ><span>{{ t('workspace_search') }}</span
                    ><kbd>Ctrl K</kbd>
                </button>
                <a
                    v-if="routes['mer.orders.index']"
                    :href="routes['mer.orders.index'] + '?action=pos'"
                    class="mer-pos-link"
                    ><i class="ti ti-device-desktop" aria-hidden="true"></i
                    >{{ t('pos_button') }}</a
                >
            </div>
        </div>
        <div class="mer-workspace-groups">
            <button
                v-for="group in groups"
                :key="group.key"
                type="button"
                :aria-pressed="currentGroup === group.key"
                @click="selectedGroup = group.key"
            >
                {{ group.label }}<span>{{ group.items.length }}</span>
            </button>
        </div>
        <div class="mer-workspace-links">
            <a
                v-for="item in currentItems"
                :key="item.routeName"
                :href="routes[item.routeName]"
                :target="item.target"
                :rel="item.target ? 'noopener noreferrer' : undefined"
                :aria-current="item.pages.includes(page) ? 'page' : undefined"
                ><i :class="item.icon" aria-hidden="true"></i>{{ t(item.label)
                }}<span v-if="item.target" aria-hidden="true">→</span></a
            >
        </div>
        <dialog
            ref="dialog"
            class="mer-command-dialog"
            aria-labelledby="mer-command-title"
            @click="backdropClose"
            @close="query = ''"
            @keydown="navigateResults"
        >
            <div class="mer-command-heading">
                <h2 id="mer-command-title">{{ t('workspace_search') }}</h2>
                <button
                    type="button"
                    :aria-label="t('workspace_close')"
                    @click="dialog?.close()"
                >
                    ×
                </button>
            </div>
            <input
                ref="input"
                v-model="query"
                class="mer-command-input"
                :placeholder="t('workspace_search_hint')"
                :aria-label="t('workspace_search')"
                role="combobox"
                aria-expanded="true"
                aria-autocomplete="list"
                aria-controls="mer-command-results"
                :aria-activedescendant="
                    results.length ? 'mer-command-' + activeIndex : undefined
                "
                autocomplete="off"
            />
            <ul
                id="mer-command-results"
                role="listbox"
                :aria-label="t('workspace_results')"
                class="mer-command-results"
            >
                <li
                    v-for="(item, index) in results"
                    :key="item.routeName"
                    role="none"
                >
                    <a
                        :id="'mer-command-' + index"
                        :href="routes[item.routeName]"
                        :target="item.target"
                        :rel="item.target ? 'noopener noreferrer' : undefined"
                        role="option"
                        :aria-selected="activeIndex === index"
                        tabindex="-1"
                        @mouseenter="activeIndex = index"
                        ><i :class="item.icon" aria-hidden="true"></i
                        ><span
                            >{{ t(item.label)
                            }}<small>{{ item.group }}</small></span
                        ><span aria-hidden="true">→</span></a
                    >
                </li>
            </ul>
            <p v-if="!results.length" class="mer-command-empty" role="status">
                {{ t('workspace_no_results') }}
            </p>
            <p class="mer-command-help">{{ t('workspace_keyboard_help') }}</p>
        </dialog>
    </nav>
</template>
<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { t } from '../services/i18n';

const props = defineProps<{ page: string; routes: Record<string, string> }>();
interface NavItem {
    routeName: string;
    label: string;
    icon: string;
    pages: string[];
    target?: string;
}
const definitions: { key: string; label: string; items: NavItem[] }[] = [
    {
        key: 'operations',
        label: 'workspace_operations',
        items: [
            {
                routeName: 'mer.dashboard',
                label: 'dashboard',
                icon: 'ti ti-layout-dashboard',
                pages: ['dashboard'],
            },
            {
                routeName: 'mer.orders.index',
                label: 'orders',
                icon: 'ti ti-shopping-cart',
                pages: ['orders'],
            },
            {
                routeName: 'mer.alerts.index',
                label: 'workspace_alerts',
                icon: 'ti ti-bell-ringing',
                pages: ['alerts'],
            },
            {
                routeName: 'mer.daily-report.index',
                label: 'workspace_daily_report',
                icon: 'ti ti-calendar-stats',
                pages: ['daily-report'],
            },
            {
                routeName: 'mer.analytics.index',
                label: 'workspace_analytics',
                icon: 'ti ti-chart-dots',
                pages: ['analytics'],
            },
        ],
    },
    {
        key: 'catalog',
        label: 'workspace_catalog',
        items: [
            {
                routeName: 'mer.products.index',
                label: 'workspace_products',
                icon: 'ti ti-package',
                pages: ['products'],
            },
            {
                routeName: 'mer.categories.index',
                label: 'workspace_categories',
                icon: 'ti ti-category-2',
                pages: ['categories'],
            },
            {
                routeName: 'mer.attributes.index',
                label: 'workspace_attributes',
                icon: 'ti ti-adjustments-alt',
                pages: ['attributes'],
            },
            {
                routeName: 'mer.tags.index',
                label: 'workspace_tags',
                icon: 'ti ti-tags',
                pages: ['tags'],
            },
            {
                routeName: 'mer.warehouses.index',
                label: 'workspace_warehouses',
                icon: 'ti ti-building-warehouse',
                pages: ['warehouses'],
            },
            {
                routeName: 'mer.promotions.index',
                label: 'workspace_promotions',
                icon: 'ti ti-ticket-discount',
                pages: ['promotions'],
            },
            {
                routeName: 'mer.orders.settings',
                label: 'shipping',
                icon: 'ti ti-truck',
                pages: ['shipping-settings'],
            },
        ],
    },
    {
        key: 'data',
        label: 'workspace_data',
        items: [
            {
                routeName: 'mer.import.index',
                label: 'import_sync',
                icon: 'ti ti-database-import',
                pages: ['import'],
            },
            {
                routeName: 'mer.fast-import.index',
                label: 'fast_import',
                icon: 'ti ti-sparkles',
                pages: ['fast-import'],
            },
            {
                routeName: 'mer.cron.index',
                label: 'cron',
                icon: 'ti ti-clock-play',
                pages: [
                    'cron',
                    'wifipro',
                    'scraper-index',
                    'scraper-form',
                    'scraper-logs',
                ],
            },
        ],
    },
    {
        key: 'system',
        label: 'workspace_system',
        items: [
            {
                routeName: 'mer.affiliate.index',
                label: 'affiliate',
                icon: 'ti ti-users-group',
                pages: ['affiliate'],
            },
            {
                routeName: 'mer.seo-tracking.index',
                label: 'workspace_seo',
                icon: 'ti ti-ad-2',
                pages: ['seo-tracking'],
            },
            {
                routeName: 'mer.apis.index',
                label: 'api_endpoints',
                icon: 'ti ti-api',
                pages: ['endpoints'],
            },
            {
                routeName: 'mer.permissions',
                label: 'permissions',
                icon: 'ti ti-shield-lock',
                pages: ['permissions'],
            },
            {
                routeName: 'mer.settings',
                label: 'settings',
                icon: 'ti ti-settings',
                pages: ['settings'],
            },
            {
                routeName: 'mer.docs.v2',
                label: 'dev_docs',
                icon: 'ti ti-book-2',
                pages: [],
                target: '_blank',
            },
        ],
    },
];
const selectedGroup = ref('');
const groups = computed(() =>
    definitions
        .map((group) => ({
            ...group,
            label: t(group.label),
            items: group.items.filter((item) =>
                Boolean(props.routes[item.routeName]),
            ),
        }))
        .filter((group) => group.items.length),
);
const currentGroup = computed(
    () =>
        groups.value.find((g) => g.key === selectedGroup.value)?.key ||
        groups.value.find((g) =>
            g.items.some((item) => item.pages.includes(props.page)),
        )?.key ||
        groups.value[0]?.key,
);
const currentItems = computed(
    () => groups.value.find((g) => g.key === currentGroup.value)?.items || [],
);
const query = ref('');
const activeIndex = ref(0);
const dialog = ref<HTMLDialogElement>();
const input = ref<HTMLInputElement>();
const normalize = (value: string) =>
    value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');
const results = computed(() =>
    groups.value
        .flatMap((group) =>
            group.items.map((item) => ({ ...item, group: group.label })),
        )
        .filter((item) =>
            normalize(t(item.label) + ' ' + item.group).includes(
                normalize(query.value.trim()),
            ),
        ),
);
watch(query, () => {
    activeIndex.value = 0;
});
async function openSearch() {
    if (!dialog.value?.open) dialog.value?.showModal();
    await nextTick();
    input.value?.focus();
}
function shortcut(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        openSearch();
    }
}
function navigateResults(event: KeyboardEvent) {
    if (['ArrowDown', 'ArrowUp'].includes(event.key) && results.value.length) {
        event.preventDefault();
        activeIndex.value =
            (activeIndex.value +
                (event.key === 'ArrowDown' ? 1 : -1) +
                results.value.length) %
            results.value.length;
        document
            .getElementById('mer-command-' + activeIndex.value)
            ?.scrollIntoView({ block: 'nearest' });
    }
    if (event.key === 'Enter' && event.target === input.value) {
        event.preventDefault();
        (
            document.getElementById(
                'mer-command-' + activeIndex.value,
            ) as HTMLAnchorElement | null
        )?.click();
    }
}
function backdropClose(event: MouseEvent) {
    if (event.target === dialog.value) {
        const rect = dialog.value!.getBoundingClientRect();
        if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
        )
            dialog.value?.close();
    }
}
onMounted(() => document.addEventListener('keydown', shortcut));
onUnmounted(() => {
    document.removeEventListener('keydown', shortcut);
    dialog.value?.close();
});
</script>
<style scoped>
.mer-workspace-nav * {
    box-sizing: border-box;
}
.mer-workspace-nav {
    --mer-nav-accent: #087f8c;
    background: var(--tblr-bg-surface, #fff);
    border: 1px solid var(--tblr-border-color, #e2e8f0);
    border-radius: 12px;
    margin-bottom: 24px;
    overflow: hidden;
    color: var(--tblr-body-color, #16243b);
}
.mer-workspace-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 18px 22px;
}
.mer-workspace-top > div:first-child {
    display: flex;
    flex-direction: column;
    gap: 3px;
}
.mer-workspace-eyebrow {
    font-size: 10px;
    letter-spacing: 0.14em;
    font-weight: 700;
    color: var(--mer-nav-accent);
}
.mer-workspace-top strong {
    font-size: 17px;
}
.mer-workspace-actions {
    display: flex;
    gap: 10px;
    align-items: center;
}
.mer-search-trigger {
    background: var(--tblr-bg-surface-secondary, #f5f7fa);
    color: var(--tblr-secondary, #536174);
    border: 1px solid var(--tblr-border-color, #e2e8f0);
    border-radius: 7px;
    min-height: 42px;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 13px;
    font-size: 12px;
}
.mer-search-trigger kbd {
    font-size: 10px;
    background: transparent;
    border: 1px solid var(--tblr-border-color, #d8e0e9);
    border-radius: 4px;
    padding: 2px 5px;
    color: inherit;
}
.mer-pos-link {
    background: #087f8c;
    color: #fff;
    padding: 10px 16px;
    min-height: 42px;
    border-radius: 7px;
    display: flex;
    gap: 9px;
    align-items: center;
    font-size: 12px;
    font-weight: 600;
    text-decoration: none;
}
.mer-workspace-groups {
    display: flex;
    gap: 5px;
    padding: 0 22px;
    overflow-x: auto;
    border-bottom: 1px solid var(--tblr-border-color, #e2e8f0);
}
.mer-workspace-groups button {
    border: 0;
    border-bottom: 3px solid transparent;
    background: transparent;
    color: var(--tblr-secondary, #536174);
    display: flex;
    align-items: center;
    gap: 7px;
    white-space: nowrap;
    min-height: 45px;
    padding: 10px 13px;
    font-size: 12px;
}
.mer-workspace-groups button[aria-pressed='true'] {
    border-bottom-color: var(--mer-nav-accent);
    color: var(--mer-nav-accent);
    font-weight: 700;
}
.mer-workspace-groups button span {
    font-size: 10px;
    background: var(--tblr-bg-surface-secondary, #eff3f8);
    border-radius: 4px;
    padding: 1px 5px;
}
.mer-workspace-links {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 14px 22px;
    min-height: 65px;
}
.mer-workspace-links a {
    display: flex;
    gap: 7px;
    align-items: center;
    padding: 8px 12px;
    min-height: 38px;
    color: inherit;
    font-size: 12px;
    text-decoration: none;
    border-radius: 6px;
}
.mer-workspace-links a:hover {
    background: var(--tblr-bg-surface-secondary, #f2f6f9);
}
.mer-workspace-links a[aria-current='page'] {
    background: #087f8c12;
    color: var(--mer-nav-accent);
    font-weight: 600;
}
.mer-workspace-nav :is(a, button, input):focus-visible {
    outline: 3px solid #087f8c;
    outline-offset: 2px;
}
.mer-command-dialog {
    color: var(--tblr-body-color, #16243b);
    background: var(--tblr-bg-surface, #fff);
    width: min(560px, calc(100vw - 32px));
    max-height: 80vh;
    border: 1px solid var(--tblr-border-color, #d8e0e9);
    border-radius: 14px;
    padding: 0;
    box-shadow: 0 30px 90px #10243b50;
    margin: 10vh auto auto;
}
.mer-command-dialog::backdrop {
    background: #10243b85;
}
.mer-command-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 18px 20px;
}
.mer-command-heading h2 {
    font-size: 17px;
    margin: 0;
}
.mer-command-heading button {
    border: 0;
    background: transparent;
    font-size: 25px;
    color: inherit;
    min-width: 40px;
    min-height: 40px;
}
.mer-command-input {
    display: block;
    width: calc(100% - 40px);
    margin: 0 20px 14px;
    border: 1px solid var(--tblr-border-color, #d8e0e9);
    border-radius: 7px;
    padding: 12px;
    font-size: 14px;
    background: inherit;
    color: inherit;
}
.mer-command-results {
    list-style: none;
    padding: 0 10px;
    margin: 0;
    max-height: 42vh;
    overflow: auto;
}
.mer-command-results a {
    padding: 12px 14px;
    display: flex;
    gap: 14px;
    align-items: center;
    border-radius: 7px;
    color: inherit;
    text-decoration: none;
    font-size: 13px;
}
.mer-command-results a[aria-selected='true'] {
    background: #087f8c14;
    color: var(--mer-nav-accent);
}
.mer-command-results a > span:first-of-type {
    flex: 1;
}
.mer-command-results small {
    display: block;
    font-size: 10px;
    color: var(--tblr-secondary, #536174);
    margin-top: 3px;
}
.mer-command-empty {
    padding: 25px;
    text-align: center;
    font-size: 13px;
}
.mer-command-help {
    border-top: 1px solid var(--tblr-border-color, #e2e8f0);
    padding: 12px 20px;
    margin: 12px 0 0;
    font-size: 10px;
    color: var(--tblr-secondary, #536174);
}
@media (max-width: 600px) {
    .mer-workspace-top {
        padding: 15px;
        align-items: start;
    }
    .mer-workspace-top strong {
        font-size: 14px;
    }
    .mer-search-trigger span,
    .mer-search-trigger kbd {
        display: none;
    }
    .mer-search-trigger {
        min-width: 42px;
        justify-content: center;
    }
    .mer-workspace-groups {
        padding-inline: 10px;
    }
    .mer-workspace-links {
        padding: 10px;
    }
    .mer-pos-link {
        padding: 10px;
        font-size: 11px;
    }
    .mer-workspace-actions {
        gap: 6px;
    }
}
</style>
