import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      {
        path: '',
        name: 'dashboard',
        component: () => import('@/pages/dashboard/DashboardPage.vue'),
        meta: { title: 'Dashboard', icon: 'HomeFilled', group: 'core' },
      },
      {
        path: 'frontend-pages',
        name: 'frontend-pages',
        component: () => import('@/pages/frontend-pages/FrontendPagesPage.vue'),
        meta: { title: 'Frontend Pages', icon: 'Reading', group: 'core' },
      },
      {
        path: 'products',
        name: 'products',
        component: () => import('@/pages/products/ProductsPage.vue'),
        meta: { title: 'Sản phẩm', icon: 'Box', group: 'catalog' },
      },
      {
        path: 'categories',
        name: 'categories',
        component: () => import('@/pages/categories/CategoriesPage.vue'),
        meta: { title: 'Danh mục', icon: 'CollectionTag', group: 'catalog' },
      },
      {
        path: 'discounts',
        name: 'discounts',
        component: () => import('@/pages/discounts/DiscountsPage.vue'),
        meta: { title: 'Mã giảm giá', icon: 'Tickets', group: 'catalog' },
      },
      {
        path: 'orders',
        name: 'orders',
        component: () => import('@/pages/orders/OrdersPage.vue'),
        meta: { title: 'Đơn hàng', icon: 'ShoppingCart', group: 'commerce' },
      },
      {
        path: 'incomplete-orders',
        name: 'incomplete-orders',
        component: () => import('@/pages/orders/IncompleteOrdersPage.vue'),
        meta: { title: 'Đơn chưa hoàn tất', icon: 'DataAnalysis', group: 'commerce' },
      },
      {
        path: 'order-returns',
        name: 'order-returns',
        component: () => import('@/pages/orders/OrderReturnsPage.vue'),
        meta: { title: 'Trả hàng', icon: 'Tickets', group: 'commerce' },
      },
      {
        path: 'shipments',
        name: 'shipments',
        component: () => import('@/pages/orders/ShipmentsPage.vue'),
        meta: { title: 'Vận chuyển', icon: 'Box', group: 'commerce' },
      },
      {
        path: 'invoices',
        name: 'invoices',
        component: () => import('@/pages/orders/InvoicesPage.vue'),
        meta: { title: 'Hóa đơn', icon: 'Reading', group: 'commerce' },
      },
      {
        path: 'reviews',
        name: 'reviews',
        component: () => import('@/pages/reviews/ReviewsPage.vue'),
        meta: { title: 'Review', icon: 'ChatRound', group: 'content' },
      },
      {
        path: 'customers',
        name: 'customers',
        component: () => import('@/pages/customers/CustomersPage.vue'),
        meta: { title: 'Khách hàng', icon: 'User', group: 'content' },
      },
      {
        path: 'contacts',
        name: 'contacts',
        component: () => import('@/pages/contacts/ContactsPage.vue'),
        meta: { title: 'Liên hệ', icon: 'ChatLineRound', group: 'content' },
      },
      {
        path: 'blogs',
        name: 'blogs',
        component: () => import('@/pages/blogs/BlogsPage.vue'),
        meta: { title: 'Blog Posts', icon: 'Document', group: 'content' },
      },
      {
        path: 'blog-categories',
        name: 'blog-categories',
        component: () => import('@/pages/blogs/BlogCategoriesPage.vue'),
        meta: { title: 'Blog Categories', icon: 'CollectionTag', group: 'content' },
      },
      {
        path: 'blog-tags',
        name: 'blog-tags',
        component: () => import('@/pages/blogs/BlogTagsPage.vue'),
        meta: { title: 'Blog Tags', icon: 'Tickets', group: 'content' },
      },
      {
        path: 'blog-reports',
        name: 'blog-reports',
        component: () => import('@/pages/blogs/BlogReportsPage.vue'),
        meta: { title: 'Blog Reports', icon: 'TrendCharts', group: 'content' },
      },
      {
        path: 'blog-settings',
        name: 'blog-settings',
        component: () => import('@/pages/blogs/BlogSettingsPage.vue'),
        meta: { title: 'Blog Settings', icon: 'Setting', group: 'content' },
      },
      {
        path: 'media',
        name: 'media',
        component: () => import('@/pages/media/MediaPage.vue'),
        meta: { title: 'Media', icon: 'Picture', group: 'catalog' },
      },
      {
        path: 'payments',
        name: 'payments',
        component: () => import('@/pages/payments/PaymentsPage.vue'),
        meta: { title: 'Thanh toán', icon: 'CreditCard', group: 'commerce' },
      },
      {
        path: 'affiliate',
        name: 'affiliate',
        component: () => import('@/pages/affiliate/AffiliatePage.vue'),
        meta: { title: 'Affiliate', icon: 'Share', group: 'commerce' },
      },
      {
        path: 'reports',
        name: 'reports',
        component: () => import('@/pages/reports/ReportsPage.vue'),
        meta: { title: 'Báo cáo', icon: 'TrendCharts', group: 'commerce' },
      },
      {
        path: 'iam',
        name: 'iam',
        component: () => import('@/pages/iam/IamPage.vue'),
        meta: { title: 'IAM', icon: 'Lock', group: 'access' },
      },
      {
        path: 'settings',
        name: 'settings',
        component: () => import('@/pages/settings/SettingsPage.vue'),
        meta: { title: 'Cài đặt', icon: 'Setting', group: 'core' },
      },
      {
        path: 'home',
        redirect: '/frontend-pages',
      },
      {
        path: 'contact',
        redirect: '/contacts',
      },
      {
        path: 'system-access',
        redirect: '/iam',
      },
      {
        path: 'payment-methods',
        redirect: '/payments',
      },
      {
        path: 'payment-transactions',
        redirect: '/payments',
      },
      {
        path: 'payment-settings',
        redirect: '/payments',
      },
      {
        path: 'payment-logs',
        redirect: '/payments',
      },
      {
        path: 'blog-posts',
        redirect: '/blogs',
      },
      {
        path: 'blogs/settings',
        redirect: '/blog-settings',
      },
      {
        path: 'customer-settings',
        redirect: '/settings',
      },
      {
        path: ':pathMatch(.*)*',
        redirect: '/',
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory('/mer-admin/'),
  routes,
})

router.beforeEach((to, _from, next) => {
  document.title = `${String(to.meta.title || 'MER')} | MER Admin`
  next()
})

export default router
