import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/HomeView.vue'),
    meta: { title: '信笺' },
  },
  {
    path: '/write',
    name: 'write',
    component: () => import('@/views/WriteView.vue'),
    meta: { title: '写信' },
  },
  {
    // 暂存草稿确认页：继续编辑必须携带同一个 letterCode 回到 /write
    path: '/save/:letterCode',
    name: 'save',
    component: () => import('@/views/SaveDraftView.vue'),
    props: true,
    meta: { title: '暂存草稿' },
  },
  {
    // 信封拆阅页：是否公开不影响凭编号访问
    path: '/inbox/:letterCode',
    name: 'inbox',
    component: () => import('@/views/InboxView.vue'),
    props: true,
    meta: { title: '拆阅信封' },
  },
  {
    path: '/public',
    name: 'public',
    component: () => import('@/views/PublicView.vue'),
    meta: { title: '公共信箱' },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(_to, _from, savedPosition) {
    return savedPosition ?? { top: 0 }
  },
})

router.afterEach((to) => {
  const title = typeof to.meta.title === 'string' ? to.meta.title : ''
  document.title = title && to.name !== 'home' ? `${title} · 信笺` : '信笺'
})

export default router
