<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../api'

const videos = ref([])
const exercises = ref([])
const form = ref({ title: '', description: '', category: '基础动作', durationSeconds: 0, exerciseId: '' })
const videoFile = ref(null)
const message = ref('')
function chooseVideo(event) { videoFile.value = event.target.files?.[0] || null }

async function load() {
  try { [videos.value, exercises.value] = await Promise.all([api.request('/admin/videos'), api.request('/exercises')]) }
  catch (error) { message.value = error.message }
}
onMounted(load)

async function uploadVideo() {
  const file = videoFile.value
  if (!file || file.type !== 'video/mp4' || !file.name.toLowerCase().endsWith('.mp4')) {
    message.value = '请选择 MP4 视频文件'; return
  }
  if (file.size > 100 * 1024 * 1024) { message.value = '视频不能超过 100 MB'; return }
  try {
    const query = new URLSearchParams({ ...form.value, exerciseId: form.value.exerciseId || '' })
    await api.request(`/admin/videos/upload?${query}`, {
      method: 'POST', body: await file.arrayBuffer(), headers: { 'Content-Type': 'video/mp4' }
    })
    message.value = '视频上传成功'
    form.value = { title: '', description: '', category: '基础动作', durationSeconds: 0, exerciseId: '' }
    videoFile.value = null
    await load()
  } catch (error) { message.value = error.message }
}

async function toggle(video) {
  try {
    await api.request(`/admin/videos/${video.id}`, {
      method: 'PUT', body: JSON.stringify({ ...video, durationSeconds: video.duration_seconds, exerciseId: video.exercise_id })
    })
    message.value = '视频状态已更新'
  } catch (error) { message.value = error.message; await load() }
}

async function remove(video) {
  if (!confirm(`确定删除“${video.title}”吗？`)) return
  try { await api.request(`/admin/videos/${video.id}`, { method: 'DELETE' }); await load() }
  catch (error) { message.value = error.message }
}
</script>

<template>
  <div>
    <div class="page-header"><h1>视频管理</h1></div>
    <p class="notice" aria-live="polite">{{ message }}</p>
    <form class="card form" @submit.prevent="uploadVideo" style="max-width:760px;margin-bottom:18px">
      <h2>新增教学视频</h2>
      <input v-model="form.title" required maxlength="120" placeholder="视频标题" />
      <input v-model="form.category" required maxlength="60" placeholder="分类" />
      <textarea v-model="form.description" maxlength="2000" rows="3" placeholder="教学说明"></textarea>
      <input v-model.number="form.durationSeconds" type="number" min="0" max="86400" required placeholder="时长（秒）" />
      <select v-model="form.exerciseId"><option value="">不关联动作</option><option v-for="exercise in exercises" :key="exercise.id" :value="exercise.id">{{ exercise.name }}</option></select>
      <label>MP4 视频（最大 100 MB）<input type="file" accept="video/mp4,.mp4" required @change="chooseVideo" /></label>
      <button class="primary">上传视频</button>
    </form>
    <div class="card" style="overflow:auto"><table><thead><tr><th>标题</th><th>分类</th><th>状态</th><th>操作</th></tr></thead>
      <tbody><tr v-for="video in videos" :key="video.id"><td>{{ video.title }}</td><td>{{ video.category }}</td><td>{{ video.enabled ? '已上架' : '已下架' }}</td><td><button @click="video.enabled = !video.enabled;toggle(video)">{{ video.enabled ? '下架' : '上架' }}</button> <button class="primary danger" @click="remove(video)">删除</button></td></tr></tbody>
    </table></div>
  </div>
</template>
