<script setup>
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'
const videos = ref([])
const category = ref('')
const notice = ref('')
const categories = computed(() => [...new Set(videos.value.map(video => video.category))])
async function load() {
  try { videos.value = await api.request(`/videos${category.value ? `?category=${encodeURIComponent(category.value)}` : ''}`) }
  catch (error) { notice.value = error.message }
}
onMounted(load)
</script>

<template>
  <div>
    <div class="page-header"><h1>动作教学视频</h1><select v-model="category" @change="load"><option value="">全部分类</option><option v-for="item in categories" :key="item" :value="item">{{ item }}</option></select></div>
    <p class="notice">{{ notice }}</p>
    <section class="grid grid-2">
      <article v-for="video in videos" :key="video.id" class="card">
        <video :src="video.video_url" :poster="video.cover_url || undefined" controls preload="metadata" playsinline style="width:100%;max-height:420px;background:#111"></video>
        <h2>{{ video.title }}</h2><p>{{ video.description }}</p>
        <small>{{ video.category }} · {{ Math.floor(video.duration_seconds / 60) }}:{{ String(video.duration_seconds % 60).padStart(2, '0') }}</small>
        <p v-if="video.exercise_id"><RouterLink :to="{ path: '/training', query: { exerciseId: video.exercise_id } }">进入关联训练 →</RouterLink></p>
      </article>
    </section>
    <p v-if="!videos.length" class="card">暂时没有已发布的视频。</p>
  </div>
</template>
