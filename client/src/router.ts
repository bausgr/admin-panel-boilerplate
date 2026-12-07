import { createRouter, createWebHistory, type RouteLocationNormalized, type RouteRecordRaw } from 'vue-router';
import { setUnauthorizedHandler } from './api/client';
import AppShell from './layouts/AppShell.vue';
import { useSessionStore } from './stores/session';

declare module 'vue-router' {
  interface RouteMeta {
    /** Page title, before " · AdminPanel". */
    title: string;
    /** Reachable without a session. */
    public?: boolean;
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: () => import('./pages/LoginPage.vue'),
    meta: { title: 'Sign in', public: true },
  },
  {
    path: '/',
    component: AppShell,
    meta: { title: 'AdminPanel' },
    children: [
      { path: '', name: 'dashboard', component: () => import('./pages/DashboardPage.vue'), meta: { title: 'Dashboard' } },
      { path: 'users', name: 'users', component: () => import('./pages/UsersPage.vue'), meta: { title: 'Users' } },
      { path: 'products', name: 'products', component: () => import('./pages/ProductsPage.vue'), meta: { title: 'Products' } },
      { path: 'orders', name: 'orders', component: () => import('./pages/OrdersPage.vue'), meta: { title: 'Orders' } },
    ],
  },
  // Old multi-page URLs (bookmarks, dashboard links) keep working.
  { path: '/index.html', redirect: { name: 'login' } },
  { path: '/dashboard.html', redirect: { name: 'dashboard' } },
  { path: '/users.html', redirect: (to) => ({ name: 'users', query: to.query }) },
  { path: '/products.html', redirect: (to) => ({ name: 'products', query: to.query }) },
  { path: '/orders.html', redirect: (to) => ({ name: 'orders', query: to.query }) },
  { path: '/:pathMatch(.*)*', redirect: { name: 'dashboard' } },
];

/** Only same-app paths are allowed after sign-in (no `//evil.example` or absolute URLs). */
export function safeRedirect(value: unknown): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')
    ? value
    : '/';
}

/** The sign-in route, remembering where to go back to (the dashboard needs no reminder). */
const loginFor = (path: string) => ({ name: 'login', query: path === '/' ? {} : { redirect: path } });

async function authGuard(to: RouteLocationNormalized) {
  const session = useSessionStore();
  if (!session.checked) {
    // Network/server errors leave the visitor signed out; the sign-in page shows the real error.
    await session.load().catch(() => null);
  }
  if (to.meta.public) {
    return session.user && to.name === 'login' ? safeRedirect(to.query.redirect) : true;
  }
  return session.user ? true : loginFor(to.fullPath);
}

export function createAppRouter(history = createWebHistory()) {
  const router = createRouter({ history, routes });
  router.beforeEach(authGuard);
  // A request still 401 after the refresh attempt: the session is gone, go to sign-in.
  setUnauthorizedHandler(() => {
    useSessionStore().clear();
    const current = router.currentRoute.value;
    if (current.name !== 'login') void router.replace(loginFor(current.fullPath));
  });
  router.afterEach((to) => {
    document.title = to.meta.title === 'AdminPanel' ? 'AdminPanel' : `${to.meta.title} · AdminPanel`;
  });
  return router;
}
