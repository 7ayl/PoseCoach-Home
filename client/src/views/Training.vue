<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Pose } from '@mediapipe/pose'
import { Camera } from '@mediapipe/camera_utils'
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils'
import { POSE_CONNECTIONS } from '@mediapipe/pose'
import { api } from '../api'

const video = ref(null)
const canvas = ref(null)
let pose, camera
const exercise = ref('squat')
const reps = ref(0)
const score = ref(100)
const feedback = ref('请将身体完整置于摄像头中')
let state = 'up'
let startedAt = Date.now()
const samples = []

function angle(a, b, c) {
  const ab = { x: a.x-b.x, y: a.y-b.y, z: (a.z||0)-(b.z||0) }
  const cb = { x: c.x-b.x, y: c.y-b.y, z: (c.z||0)-(b.z||0) }
  const dot = ab.x*cb.x + ab.y*cb.y + ab.z*cb.z
  const norm = Math.sqrt(ab.x*ab.x+ab.y*ab.y+ab.z*ab.z) * Math.sqrt(cb.x*cb.x+cb.y*cb.y+cb.z*cb.z)
  return norm ? Math.acos(Math.max(-1, Math.min(1, dot/norm))) * 180/Math.PI : 0
}

function smoothPoint(p) {
  if (!p) return p
  samples.push(p)
  if (samples.length > 5) samples.shift()
  return { x: samples.reduce((v,x)=>v+x.x,0)/samples.length, y: samples.reduce((v,x)=>v+x.y,0)/samples.length, z:p.z }
}

function evaluate(lm) {
  if (!lm) return
  if (exercise.value === 'squat') {
    const hip = smoothPoint(lm[24]), knee = lm[26], ankle = lm[28]
    const leftKnee = hip ? angle(hip, knee, ankle) : 180
    const hipRight = lm[23], kneeRight = lm[25], ankleRight = lm[27]
    const rightKnee = angle(hipRight, kneeRight, ankleRight)
    const kneeAngle = (leftKnee + rightKnee)/2
    let quality = 100
    if (kneeAngle < 80) { feedback.value = '下蹲不要过深'; quality -= 20 }
    else if (kneeAngle > 150) { feedback.value = '请继续下蹲'; quality -= 5 }
    else { feedback.value = '姿势良好，保持稳定' }
    const kneeDiff = Math.abs(leftKnee-rightKnee)
    if (kneeDiff > 12) { feedback.value = '左右膝盖高度不对称'; quality -= 15 }
    score.value = Math.max(0, quality)
    if (kneeAngle < 105 && state === 'up') state = 'down'
    if (kneeAngle > 150 && state === 'down') { reps.value++; state = 'up' }
  } else {
    const shoulder = lm[12], elbow = lm[14], wrist = lm[16]
    const elbowAngle = angle(shoulder, elbow, wrist)
    if (elbowAngle < 85) { feedback.value = '下落幅度到位'; score.value = 95 }
    else if (elbowAngle > 155) { feedback.value = '手臂已伸直'; score.value = 100 }
    else { feedback.value = '控制速度并保持核心收紧'; score.value = 88 }
    if (elbowAngle < 95 && state === 'up') state = 'down'
    if (elbowAngle > 155 && state === 'down') { reps.value++; state = 'up' }
  }
}

function onResults(results) {
  const ctx = canvas.value.getContext('2d')
  ctx.save(); ctx.clearRect(0, 0, canvas.value.width, canvas.value.height)
  if (results.image) ctx.drawImage(results.image, 0, 0, canvas.value.width, canvas.value.height)
  if (results.poseLandmarks) {
    drawConnectors(ctx, results.poseLandmarks, POSE_CONNECTIONS, { color:'#39d98a', lineWidth:3 })
    drawLandmarks(ctx, results.poseLandmarks, { color:'#fff', lineWidth:1, radius:3 })
    evaluate(results.poseLandmarks)
  }
  ctx.restore()
}

onMounted(async () => {
  startedAt = Date.now()
  pose = new Pose({ locateFile: file => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}` })
  pose.setOptions({ modelComplexity: 1, smoothLandmarks: true, minDetectionConfidence:.5, minTrackingConfidence:.5 })
  pose.onResults(onResults)
  camera = new Camera(video.value, { onFrame: async()=>{ await pose.send({image:video.value}) }, width:640, height:480 })
  await camera.start()
})

onBeforeUnmount(() => { if (camera) camera.stop(); if (pose) pose.close() })

async function saveRecord() {
  try {
    const durationSeconds = Math.max(1, Math.round((Date.now()-startedAt)/1000))
    await api.request('/records', { method:'POST', body:JSON.stringify({ exerciseId: exercise.value==='squat'?1:2, durationSeconds, reps:reps.value, qualityScore:score.value, feedbackSummary:feedback.value }) })
    feedback.value = '训练记录已保存'
  } catch (error) { feedback.value = error.message }
}
</script>

<template>
  <div>
    <div class="page-header"><h1>实时动作训练</h1><select v-model="exercise"><option value="squat">深蹲</option><option value="pushup">俯卧撑</option></select></div>
    <div class="grid grid-2">
      <div class="card">
        <div style="position:relative"><video ref="video" autoplay muted playsinline style="display:none"></video><canvas ref="canvas" width="640" height="480" style="width:100%;border-radius:10px;background:#111"></canvas></div>
      </div>
      <div class="grid">
        <div class="card"><div class="metric">{{ reps }}</div><p>完成次数</p></div>
        <div class="card"><div class="metric">{{ score }}分</div><p>动作标准率</p></div>
        <div class="card"><h3>实时提示</h3><p>{{ feedback }}</p><button class="primary" @click="saveRecord">保存本次训练</button></div>
      </div>
    </div>
  </div>
</template>
