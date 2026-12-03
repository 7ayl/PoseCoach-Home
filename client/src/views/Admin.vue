<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../api'
const users = ref([])
const exercises = ref([])
const message = ref('')
async function load() {
  try { users.value=await api.request('/admin/users'); exercises.value=await api.request('/admin/exercises') } catch(e){message.value=e.message}
}
async function saveExercise(item) {
  try {
    let thresholds
    try { thresholds = typeof item.thresholds === 'string' ? JSON.parse(item.thresholds) : item.thresholds } catch { thresholds={} }
    await api.request(`/admin/exercises/${item.id}`,{method:'PUT',body:JSON.stringify({name:item.name,description:item.description,durationTarget:item.duration_target,repTarget:item.rep_target,enabled:item.enabled,thresholds})})
    message.value='动作配置已保存'
  } catch(e){message.value=e.message}
}
onMounted(load)
</script>

<template>
  <div><div class="page-header"><h1>管理员后台</h1></div><p class="notice">{{ message }}</p>
    <div class="card"><h2>动作配置</h2><table><thead><tr><th>动作</th><th>说明</th><th>目标次数</th><th>启用</th><th>操作</th></tr></thead>
      <tbody><tr v-for="item in exercises" :key="item.id"><td><input v-model="item.name"/></td><td><input v-model="item.description"/></td><td><input v-model="item.rep_target" type="number"/></td><td><input v-model="item.enabled" type="checkbox"/></td><td><button class="primary" @click="saveExercise(item)">保存</button></td></tr></tbody>
    </table></div>
    <div class="card" style="margin-top:16px"><h2>用户列表</h2><table><thead><tr><th>ID</th><th>用户名</th><th>角色</th><th>身高</th><th>体重</th></tr></thead>
      <tbody><tr v-for="item in users" :key="item.id"><td>{{ item.id }}</td><td>{{ item.username }}</td><td>{{ item.role }}</td><td>{{ item.height_cm || '-' }}</td><td>{{ item.weight_kg || '-' }}</td></tr></tbody>
    </table></div>
  </div>
</template>
