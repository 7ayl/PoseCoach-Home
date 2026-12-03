<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Pose } from '@mediapipe/pose'
import { Camera } from '@mediapipe/camera_utils'
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils'
import { POSE_CONNECTIONS } from '@mediapipe/pose'
import { api } from '../api'
import { PoseCoachEngine } from '../poseCoach'

const video = ref(null)
const canvas = ref(null)
const exercise = ref('squat')
const reps = ref(0)
const score = ref(100)
const feedback = ref('请后退，确保全身入镜')
const faceMaskEnabled = ref(localStorage.getItem('face_mask_enabled') === 'true')
const cameraError = ref('')
const engine = new PoseCoachEngine()
let pose, camera, currentLandmarks = null
let startedAt = Date.now()

watch(exercise, value => {
  engine.setExercise(value)
  reps.value = 0
  score.value = 100
  feedback.value = '请后退，确保全身入镜'
  currentLandmarks = null
})

watch(faceMaskEnabled, async enabled => {
  localStorage.setItem('face_mask_enabled', String(enabled))
  if (localStorage.getItem('posecoach_token')) {
    try { await api.request('/preferences', { method: 'PUT', body: JSON.stringify({ faceMaskEnabled: enabled }) }) }
    catch (error) { cameraError.value = `隐私偏好未能同步：${error.message}` }
  }
  renderLatest()
})

function drawFaceMask(ctx, landmarks) {
  if (!faceMaskEnabled.value || !landmarks?.[0]) return
  const face = [landmarks[0], landmarks[7], landmarks[8], landmarks[3], landmarks[6]].filter(Boolean)
  if (!face.length) return
  const xs = face.map(point => point.x * canvas.value.width)
  const ys = face.map(point => point.y * canvas.value.height)
  const left = Math.min(...xs) - 16
  const top = Math.min(...ys) - 18
  const width = Math.max(38, Math.max(...xs) - Math.min(...xs) + 32)
  const height = Math.max(48, Math.max(...ys) - Math.min(...ys) + 32)
  ctx.save()
  ctx.fillStyle = 'rgba(18, 55, 42, 0.96)'
  ctx.beginPath()
  ctx.ellipse(left + width / 2, top + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function renderLatest() {
  if (!canvas.value || !currentLandmarks) return
  const ctx = canvas.value.getContext('2d')
  drawFaceMask(ctx, currentLandmarks)
}

function onResults(results) {
  if (!canvas.value) return
  const ctx = canvas.value.getContext('2d')
  ctx.save()
  ctx.clearRect(0, 0, canvas.value.width, canvas.value.height)
  if (results.image) ctx.drawImage(results.image, 0, 0, canvas.value.width, canvas.value.height)
  currentLandmarks = results.poseLandmarks || null
  if (currentLandmarks) {
    drawConnectors(ctx, currentLandmarks, POSE_CONNECTIONS, { color: '#39d98a', lineWidth: 3 })
    drawLandmarks(ctx, currentLandmarks, { color: '#fff', lineWidth: 1, radius: 3 })
    const result = engine.process(currentLandmarks)
    reps.value = result.reps
    score.value = result.valid ? result.score : 0
    feedback.value = result.message.text
    drawFaceMask(ctx, currentLandmarks)
  } else {
    const result = engine.process(null)
    score.value = 0
    feedback.value = result.message.text
  }
  ctx.restore()
}

onMounted(async () => {
  startedAt = Date.now()
  if (localStorage.getItem('posecoach_token')) {
    try {
      const preferences = await api.request('/preferences')
      faceMaskEnabled.value = preferences.faceMaskEnabled
      localStorage.setItem('face_mask_enabled', String(preferences.faceMaskEnabled))
    } catch { /* use local preference when offline or migration is pending */ }
  }
  try {
    pose = new Pose({ locateFile: file => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}` })
    pose.setOptions({ modelComplexity: 1, smoothLandmarks: true, minDetectionConfidence: .5, minTrackingConfidence: .5 })
    pose.onResults(onResults)
    camera = new Camera(video.value, {
      onFrame: async () => { if (pose && video.value?.readyState >= 2) await pose.send({ image: video.value }) },
      width: 640,
      height: 480
    })
    await camera.start()
  } catch (error) {
    cameraError.value = `无法启动摄像头：${error.message || '请检查权限并使用 HTTPS 或 localhost'}`
    feedback.value = '请允许摄像头权限并确保全身入镜'
  }
})

onBeforeUnmount(() => {
  if (camera) camera.stop()
  if (pose) pose.close()
})

async function saveRecord() {
  if (!localStorage.getItem('posecoach_token')) {
    feedback.value = '请先登录后保存训练记录'
    return
  }
  try {
    const durationSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000))
    await api.request('/records', {
      method: 'POST',
      body: JSON.stringify({ exerciseId: exercise.value === 'squat' ? 1 : 2, durationSeconds, reps: reps.value, qualityScore: score.value, feedbackSummary: feedback.value })
    })
    feedback.value = '训练记录已保存'
  } catch (error) { feedback.value = error.message }
}
</script>

<template>
  <div>
    <div class="page-header">
      <h1>实时动作训练</h1>
      <label>动作 <select v-model="exercise"><option value="squat">深蹲</option><option value="pushup">俯卧撑</option></select></label>
    </div>
    <p v-if="cameraError" class="notice">{{ cameraError }}</p>
    <div class="grid grid-2">
      <div class="card">
        <label style="display:block;margin-bottom:12px"><input v-model="faceMaskEnabled" type="checkbox" /> 遮挡面部</label>
        <video ref="video" autoplay muted playsinline style="display:none"></video>
        <canvas ref="canvas" width="640" height="480" style="width:100%;border-radius:10px;background:#111"></canvas>
      </div>
      <div class="grid">
        <div class="card"><div class="metric">{{ reps }}</div><p>完整动作次数</p></div>
        <div class="card"><div class="metric">{{ score }}分</div><p>当前动作评估</p></div>
        <div class="card"><h3>实时提示</h3><p aria-live="polite">{{ feedback }}</p><button class="primary" @click="saveRecord">保存本次训练</button></div>
      </div>
    </div>
    <p class="notice">摄像头画面仅在浏览器内处理，不会上传或保存视频。</p>
  </div>
</template>
