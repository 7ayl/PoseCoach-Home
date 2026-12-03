<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../api'
const ranking = ref([])
const message = ref('')
onMounted(load)
async function load() {
  try { ranking.value = await api.request('/ranking') } catch (e) { message.value = e.message }
}
async function checkIn() {
  try { message.value = (await api.request('/check-in',{method:'POST'})).message; await load() } catch (e) { message.value = e.message }
}
</script>

<template>
  <div><div class="page-header"><h1>打卡排行榜</h1><button class="primary" @click="checkIn">今日打卡</button></div>
    <p class="notice">{{ message }}</p>
    <div class="card"><table><thead><tr><th>排名</th><th>用户</th><th>累计打卡</th><th>积分</th></tr></thead>
      <tbody><tr v-for="(item,index) in ranking" :key="item.username"><td>{{ index+1 }}</td><td>{{ item.username }}</td><td>{{ item.days }} 天</td><td>{{ item.points }}</td></tr></tbody>
    </table></div>
  </div>
</template>
