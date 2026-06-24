import { createRouter, createWebHashHistory } from 'vue-router';
import { auth } from './store.js';
import LoginView from './views/LoginView.vue';
import DashboardView from './views/DashboardView.vue';
import ConfigView from './views/ConfigView.vue';

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/dashboard' },
    { path: '/login', component: LoginView },
    { path: '/dashboard', component: DashboardView, meta: { auth: true } },
    { path: '/config', component: ConfigView, meta: { auth: true } },
  ],
});

router.beforeEach((to) => {
  if (to.meta.auth && !auth.isAuthed()) return '/login';
  if (to.path === '/login' && auth.isAuthed()) return '/dashboard';
  return true;
});
