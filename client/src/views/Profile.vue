<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../api'
const profile = ref({})
const heightCm = ref('')
const weightKg = ref('')
const message = ref('')

onMounted(async () => {
  try {
    profile.value = await api.request('/profile')
    heightCm.value = profile.value.height_cm || ''
    weightKg.value = profile.value.weight_kg || ''
  } catch (e) { message.value = e.message }
})
async function save() {
  try { await api.request('/profile',{method:'PUT',body:JSON.stringify({heightCm:heightCm.value,weightKg:weightKg.value})}); message.value='身体数据已保存' } catch (e) { message.value=e.message }
}
</script>

<template>
  <div><div class="page-header"><h1>个人中心</h1></div><div class="card">
    <p>用户名：{{ profile.username }}</p><p>注册时间：{{ profile.created_at }}</p>
    <div class="form"><input v-model="heightCm" type="number" placeholder="身高（cm）"/><input v-model="weightKg" type="number" step="0.1" placeholder="体重（kg）"/><button class="primary" @click="save">保存身体数据</button></div>
    <p class="notice">{{ message }}</p>
  </div></div>
</template>
