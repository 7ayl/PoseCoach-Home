import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import './style.css'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: () => import('./views/Home.vue') },
    { path: '/training', component: () => import('./views/Training.vue') },
    { path: '/stats', component: () => import('./views/Stats.vue') },
    { path: '/ranking', component: () => import('./views/Ranking.vue') },
    { path: '/profile', component: () => import('./views/Profile.vue') },
    { path: '/community', component: () => import('./views/Community.vue') },
    { path: '/videos', component: () => import('./views/Videos.vue') },
    { path: '/admin/videos', component: () => import('./views/VideoAdmin.vue') },
    { path: '/admin', component: () => import('./views/Admin.vue') }
  ]
})

createApp(App).use(router).mount('#app')
