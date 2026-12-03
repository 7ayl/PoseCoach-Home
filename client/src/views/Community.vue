import { onMounted, ref } from 'vue'
import { api } from '../api'

const posts = ref([])
const page = ref(1)
const total = ref(0)
const content = ref('')
const selectedImage = ref(null)
const comments = ref({})
const commentDraft = ref({})
const notice = ref('')
const loggedIn = ref(Boolean(localStorage.getItem('posecoach_token')))
const currentUser = JSON.parse(localStorage.getItem('posecoach_user') || 'null')
const pageSize = 10

async function loadPosts() {
  try {
    const result = await api.request(`/community/posts?page=${page.value}&limit=${pageSize}`)
    posts.value = result.items
    total.value = Number(result.total)
  } catch (error) { notice.value = error.message }
}

onMounted(loadPosts)
function chooseImage(event) { selectedImage.value = event.target.files?.[0] || null }

async function publish() {
  try {
    let imageUrl = null
    if (selectedImage.value) {
      const file = selectedImage.value
      if (file.size > 5 * 1024 * 1024) throw new Error('图片不能超过 5 MB')
      const uploaded = await api.request('/community/images', {
        method: 'POST', body: await file.arrayBuffer(),
        headers: { 'Content-Type': file.type }
      })
      imageUrl = uploaded.imageUrl
    }
    await api.request('/community/posts', {
      method: 'POST', body: JSON.stringify({ content: content.value, imageUrl })
    })
    content.value = ''; selectedImage.value = null; notice.value = '动态已发布'; page.value = 1
    await loadPosts()
  } catch (error) { notice.value = error.message }
}

async function toggleLike(post) {
  try {
    const result = await api.request(`/community/posts/${post.id}/like`, { method: 'PUT' })
    post.likes_count = result.likes
    post.liked = result.liked
  } catch (error) { notice.value = error.message }
}

async function loadComments(post) {
  try { comments.value[post.id] = await api.request(`/community/posts/${post.id}/comments`) }
  catch (error) { notice.value = error.message }
}

async function addComment(post) {
  try {
    await api.request(`/community/posts/${post.id}/comments`, {
      method: 'POST', body: JSON.stringify({ content: commentDraft.value[post.id] })
    })
    commentDraft.value[post.id] = ''
    await loadComments(post)
    post.comments_count = Number(post.comments_count) + 1
  } catch (error) { notice.value = error.message }
}

async function removePost(post) {
  if (!confirm('确定删除这条动态吗？')) return
  try { await api.request(`/community/posts/${post.id}`, { method: 'DELETE' }); await loadPosts() }
  catch (error) { notice.value = error.message }
}

function canDelete(post) {
  return currentUser && (String(currentUser.id) === String(post.user_id) || currentUser.role === 'admin')
}
</script>

<template>
  <div>
    <div class="page-header"><h1>交流广场</h1></div>
    <p class="notice" aria-live="polite">{{ notice }}</p>
    <section v-if="loggedIn" class="card" style="margin-bottom:16px">
      <h2>分享训练心得</h2>
      <textarea v-model="content" maxlength="2000" rows="4" placeholder="记录今天的训练感受……" style="width:100%;padding:12px"></textarea>
      <p><input type="file" accept="image/jpeg,image/png,image/webp" @change="chooseImage" /></p>
      <button class="primary" :disabled="!content.trim()" @click="publish">发布动态</button>
    </section>
    <p v-else class="card">登录后即可发布动态、点赞和评论。当前可浏览公开内容。</p>
    <article v-for="post in posts" :key="post.id" class="card" style="margin-bottom:14px">
      <div class="page-header"><strong>{{ post.username }}</strong><small>{{ new Date(post.created_at).toLocaleString() }}</small></div>
      <p style="white-space:pre-wrap">{{ post.content }}</p>
      <img v-if="post.image_url" :src="post.image_url" alt="动态配图" style="max-width:100%;max-height:420px;object-fit:contain" />
      <div style="display:flex;gap:12px;align-items:center;margin-top:12px">
        <button class="primary" :disabled="!loggedIn" @click="toggleLike(post)">点赞 {{ post.likes_count }}</button>
        <button @click="loadComments(post)">评论 {{ post.comments_count }}</button>
        <button v-if="canDelete(post)" class="primary danger" @click="removePost(post)">删除</button>
      </div>
      <div v-if="comments[post.id]" style="margin-top:12px">
        <p v-for="comment in comments[post.id]" :key="comment.id"><strong>{{ comment.username }}：</strong>{{ comment.content }}</p>
      </div>
      <form v-if="loggedIn" @submit.prevent="addComment(post)" style="display:flex;gap:8px;margin-top:8px">
        <input v-model="commentDraft[post.id]" maxlength="1000" required placeholder="写下评论" style="flex:1;padding:9px" />
        <button class="primary">发送</button>
      </form>
    </article>
    <div class="page-header">
      <button :disabled="page <= 1" @click="page--;loadPosts()">上一页</button>
      <span>第 {{ page }} 页 / {{ Math.max(1, Math.ceil(total / pageSize)) }} 页</span>
      <button :disabled="page * pageSize >= total" @click="page++;loadPosts()">下一页</button>
    </div>
  </div>
</template>
