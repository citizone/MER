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
        meta: { title: 'Dashboard', icon: 'HomeFilled' },
      },
      {
        path: 'products',
        name: 'products',
        component: () => import('@/pages/products/ProductsPage.vue'),
        meta: { title: 'Sản phẩm', icon: 'Box' },
      },
      {
        path: 'categories',
        name: 'categories',
        component: () => import('@/pages/categories/CategoriesPage.vue'),
        meta: { title: 'Danh mục', icon: 'CollectionTag' },
      },
      {
        path: 'orders',
        name: 'orders',
        component: () => import('@/pages/orders/OrdersPage.vue'),
        meta: { title: 'Đơn hàng', icon: 'ShoppingCart' },
      },
      {
        path: 'reviews',
        name: 'reviews',
        component: () => import('@/pages/reviews/ReviewsPage.vue'),
        meta: { title: 'Review', icon: 'ChatRound' },
      },
      {
        path: 'customers',
        name: 'customers',
        component: () => import('@/pages/customers/CustomersPage.vue'),
        meta: { title: 'Khách hàng', icon: 'User' },
      },
      {
        path: 'blogs',
        name: 'blogs',
        component: () => import('@/pages/blogs/BlogsPage.vue'),
        meta: { title: 'Blogs', icon: 'Document' },
      },
      {
        path: 'media',
        name: 'media',
        component: () => import('@/pages/media/MediaPage.vue'),
        meta: { title: 'Media', icon: 'Picture' },
      },
      {
        path: 'payments',
        name: 'payments',
        component: () => import('@/pages/payments/PaymentsPage.vue'),
        meta: { title: 'Thanh toán', icon: 'CreditCard' },
      },
      {
        path: 'affiliate',
        name: 'affiliate',
        component: () => import('@/pages/affiliate/AffiliatePage.vue'),
        meta: { title: 'Affiliate', icon: 'Share' },
      },
      {
        path: 'reports',
        name: 'reports',
        component: () => import('@/pages/reports/ReportsPage.vue'),
        meta: { title: 'Báo cáo', icon: 'TrendCharts' },
      },
      {
        path: 'iam',
        name: 'iam',
        component: () => import('@/pages/iam/IamPage.vue'),
        meta: { title: 'IAM', icon: 'Lock' },
      },
      {
        path: 'settings',
        name: 'settings',
        component: () => import('@/pages/settings/SettingsPage.vue'),
        meta: { title: 'Cài đặt', icon: 'Setting' },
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
