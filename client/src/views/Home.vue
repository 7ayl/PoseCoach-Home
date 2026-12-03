<script setup>
import { reactive, ref } from 'vue'
import { api } from '../api'

const form = reactive({ username: '', password: '', heightCm: '', weightKg: '' })
const user = ref(JSON.parse(localStorage.getItem('posecoach_user') || 'null'))
const message = ref('')

async function submit(mode) {
  message.value = ''
  try {
    const data = await api.request(`/auth/${mode}`, { method: 'POST', body: JSON.stringify(form) })
    localStorage.setItem('posecoach_token', data.token)
    localStorage.setItem('posecoach_user', JSON.stringify(data.user))
    user.value = data.user
  } catch (error) { message.value = error.message }
}
async function checkIn() {
  try { message.value = (await api.request('/check-in', { method: 'POST' })).message } catch (error) { message.value = error.message }
}
</script>

<template>
  <div>
    <div class="page-header"><h1>居家健身动作指导</h1></div>
    <section class="grid grid-3">
      <div class="card"><h3>实时姿态捕捉</h3><p>浏览器摄像头提取 33 个骨骼关键点。</p></div>
      <div class="card"><h3>动作纠正</h3><p>根据关节角度与左右对称性给出即时反馈。</p></div>
      <div class="card"><h3>训练统计</h3><p>记录动作次数、训练时长与标准率趋势。</p></div>
    </section>

    <section class="card" style="margin-top:16px">
      <template v-if="user">
        <h2>欢迎，{{ user.username }}</h2>
        <button class="primary" @click="checkIn">今日打卡</button>
      </template>
      <template v-else>
        <h2>登录 / 注册</h2>
        <div class="form">
          <input v-model="form.username" placeholder="用户名" />
          <input v-model="form.password" type="password" placeholder="密码（至少6位）" />
          <input v-model="form.heightCm" type="number" placeholder="身高 cm（注册可选）" />
          <input v-model="form.weightKg" type="number" placeholder="体重 kg（注册可选）" />
          <div><button class="primary" @click="submit('login')">登录</button> <button class="primary" @click="submit('register')">注册</button></div>
        </div>
      </template>
      <p class="notice">{{ message }}</p>
    </section>
  </div>
</template>
