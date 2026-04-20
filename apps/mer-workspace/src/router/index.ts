import { createRouter, createWebHistory } from 'vue-router'
import AffiliateCommissionsPage from '@/pages/AffiliateCommissionsPage.vue'
import AffiliateLinksPage from '@/pages/AffiliateLinksPage.vue'
import AffiliatePayoutsPage from '@/pages/AffiliatePayoutsPage.vue'
import DiscountsPage from '@/pages/DiscountsPage.vue'
import FooterPage from '@/pages/FooterPage.vue'
import HomePage from '@/pages/HomePage.vue'
import MenuPage from '@/pages/MenuPage.vue'
import NotFoundRoutePage from '@/pages/NotFoundRoutePage.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/admin/mer', redirect: '/admin/mer/home' },
    { path: '/admin/mer/home', component: HomePage, meta: { module: 'home' } },
    { path: '/admin/mer/settings', component: MenuPage, meta: { module: 'menu' } },
    { path: '/admin/mer/contact-settings', component: FooterPage, meta: { module: 'footer' } },
    { path: '/admin/mer/workspace/menu', component: MenuPage, meta: { module: 'menu' } },
    { path: '/admin/mer/workspace/footer', component: FooterPage, meta: { module: 'footer' } },
    { path: '/admin/mer/system-access/discounts', component: DiscountsPage, meta: { module: 'discounts' } },
    { path: '/admin/mer/affiliate', component: AffiliateLinksPage, meta: { module: 'affiliate-links' } },
    { path: '/admin/mer/affiliate/links', component: AffiliateLinksPage, meta: { module: 'affiliate-links' } },
    { path: '/admin/mer/affiliate/commissions', component: AffiliateCommissionsPage, meta: { module: 'affiliate-commissions' } },
    { path: '/admin/mer/affiliate/payouts', component: AffiliatePayoutsPage, meta: { module: 'affiliate-payouts' } },
    { path: '/admin/:pathMatch(.*)*', component: NotFoundRoutePage },
  ],
})

export default router
