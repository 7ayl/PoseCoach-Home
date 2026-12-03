<template>
  <div class="app-shell">
    <aside class="sidebar">
      <RouterLink class="brand" to="/">PoseCoach</RouterLink>
      <nav>
        <RouterLink to="/">首页</RouterLink>
        <RouterLink to="/training">实时训练</RouterLink>
        <RouterLink to="/stats">训练统计</RouterLink>
        <RouterLink to="/ranking">打卡榜</RouterLink>
        <RouterLink to="/profile">个人中心</RouterLink>
        <RouterLink to="/admin">管理后台</RouterLink>
      </nav>
      <button v-if="token" class="logout" @click="logout">退出登录</button>
    </aside>
    <main><RouterView /></main>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
const router = useRouter()
const token = computed(() => localStorage.getItem('posecoach_token'))
function logout() {
  localStorage.clear()
  router.push('/')
}
</script>
