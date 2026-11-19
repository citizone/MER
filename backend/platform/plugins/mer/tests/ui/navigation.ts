import { createApp } from 'vue';
import MerNav from '../../resources/js/components/MerNav.vue';
import { setTranslations } from '../../resources/js/services/i18n';
import translations from '../../resources/lang/vi.json';

setTranslations(translations, 'vi');
createApp(MerNav, {
    page: 'orders',
    routes: {
        'mer.dashboard': '#dashboard',
        'mer.orders.index': '#destination',
        'mer.warehouses.index': '#warehouses',
        'mer.alerts.index': '#alerts',
        'mer.settings': '#settings',
        'mer.permissions': '',
    },
}).mount('#nav-preview');
