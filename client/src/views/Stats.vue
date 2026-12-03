<script setup>
import { onMounted, ref } from 'vue'
import VChart from 'vue-echarts'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { api } from '../api'

use([CanvasRenderer, LineChart, GridComponent, TooltipComponent, LegendComponent])

const summary = ref({ sessions: 0, duration: 0, reps: 0, quality: 0 })
const records = ref([])
const trend = ref([])
const error = ref('')

const lineOption = ref({
  tooltip: { trigger: 'axis' },
  legend: { data: ['训练时长', '标准率'] },
  xAxis: { type: 'category', data: [] },
  yAxis: [{ type: 'value', name: '秒' }, { type: 'value', name: '分', max: 100 }],
  series: []
})

onMounted(async () => {
  try {
    const [stats, history] = await Promise.all([api.request('/stats'), api.request('/records')])
    summary.value = stats.summary
    trend.value = stats.trend
    records.value = history
    lineOption.value = {
      tooltip: { trigger: 'axis' },
      legend: { data: ['训练时长', '标准率'] },
      xAxis: { type: 'category', data: trend.value.map(x => x.date) },
      yAxis: [{ type: 'value', name: '秒' }, { type: 'value', name: '分', max: 100 }],
      series: [
        { name: '训练时长', type: 'line', smooth: true, data: trend.value.map(x => Number(x.duration)) },
        { name: '标准率', type: 'line', smooth: true, yAxisIndex: 1, data: trend.value.map(x => Number(x.quality).toFixed(1)) }
      ]
    }
  } catch (e) { error.value = e.message }
})
</script>

<template>
  <div>
    <div class="page-header"><h1>训练统计</h1></div>
    <p v-if="error" class="notice">{{ error }}</p>
    <section class="grid grid-3">
      <div class="card"><div class="metric">{{ summary.sessions }}</div><p>训练次数</p></div>
      <div class="card"><div class="metric">{{ summary.duration }}</div><p>训练秒数</p></div>
      <div class="card"><div class="metric">{{ Number(summary.quality).toFixed(1) }}</div><p>平均标准率</p></div>
    </section>
    <div class="card" style="margin-top:16px;height:360px"><VChart :option="lineOption" autoresize /></div>
    <div class="card" style="margin-top:16px;overflow:auto">
      <h2>训练记录</h2>
      <table><thead><tr><th>动作</th><th>次数</th><th>时长</th><th>标准率</th><th>反馈</th><th>日期</th></tr></thead>
        <tbody><tr v-for="record in records" :key="record.id"><td>{{ record.exercise_name || '自由训练' }}</td><td>{{ record.reps }}</td><td>{{ record.duration_seconds }}秒</td><td>{{ record.quality_score }}</td><td>{{ record.feedback_summary }}</td><td>{{ record.created_at }}</td></tr></tbody>
      </table>
    </div>
  </div>
</template>
