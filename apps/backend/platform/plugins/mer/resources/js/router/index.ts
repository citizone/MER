import { createRouter, createWebHistory, RouteRecordRaw } from 'vue-router'
import Layout from '@/layouts/MainLayout.vue'

const routes: RouteRecordRaw[] = [
  {
    path: '/admin/mer',
    component: Layout,
    redirect: '/admin/mer/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/Index.vue'),
        meta: { title: 'Dashboard', icon: 'DataAnalysis' }
      },
      {
        path: 'products',
        name: 'Products',
        component: () => import('@/views/products/Index.vue'),
        meta: { title: 'Sản phẩm', icon: 'Box' }
      },
      {
        path: 'products/create',
        name: 'ProductCreate',
        component: () => import('@/views/products/Form.vue'),
        meta: { title: 'Thêm sản phẩm', hidden: true }
      },
      {
        path: 'products/:id/edit',
        name: 'ProductEdit',
        component: () => import('@/views/products/Form.vue'),
        meta: { title: 'Sửa sản phẩm', hidden: true }
      },
      {
        path: 'product-categories',
        name: 'ProductCategories',
        component: () => import('@/views/product-categories/Index.vue'),
        meta: { title: 'Danh mục SP', icon: 'FolderOpened' }
      },
      {
        path: 'categories',
        name: 'Categories',
        component: () => import('@/views/categories/Index.vue'),
        meta: { title: 'Danh mục', icon: 'Folder' }
      },
      {
        path: 'orders',
        name: 'Orders',
        component: () => import('@/views/orders/Index.vue'),
        meta: { title: 'Đơn hàng', icon: 'ShoppingCart' }
      },
      {
        path: 'orders/:id',
        name: 'OrderDetail',
        component: () => import('@/views/orders/Detail.vue'),
        meta: { title: 'Chi tiết đơn hàng', hidden: true }
      },
      {
        path: 'customers',
        name: 'Customers',
        component: () => import('@/views/customers/Index.vue'),
        meta: { title: 'Khách hàng', icon: 'User' }
      },
      {
        path: 'payments',
        name: 'Payments',
        component: () => import('@/views/payments/Index.vue'),
        meta: { title: 'Thanh toán', icon: 'CreditCard' }
      },
      {
        path: 'affiliate',
        name: 'Affiliate',
        component: () => import('@/views/affiliate/Index.vue'),
        meta: { title: 'Affiliate', icon: 'Share' }
      },
      {
        path: 'blogs',
        name: 'Blogs',
        component: () => import('@/views/blogs/Index.vue'),
        meta: { title: 'Blog', icon: 'Document' }
      },
      {
        path: 'contacts',
        name: 'Contacts',
        component: () => import('@/views/contacts/Index.vue'),
        meta: { title: 'Liên hệ', icon: 'Message' }
      },
      {
        path: 'media',
        name: 'Media',
        component: () => import('@/views/media/Index.vue'),
        meta: { title: 'Media', icon: 'Picture' }
      },
      {
        path: 'reports',
        name: 'Reports',
        component: () => import('@/views/reports/Index.vue'),
        meta: { title: 'Báo cáo', icon: 'TrendCharts' }
      },
      {
        path: 'settings',
        name: 'Settings',
        component: () => import('@/views/settings/Index.vue'),
        meta: { title: 'Cài đặt', icon: 'Setting' }
      }
    ]
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
