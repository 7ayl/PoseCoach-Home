const CONFIG = Object.freeze({
  visibility: 0.6,
  candidateStableMs: 260,
  minimumMessageMs: 800,
  minimumStateMs: 280,
  squatEnterDown: 108,
  squatReturnUp: 158,
  pushupEnterDown: 92,
  pushupReturnUp: 158,
  bilateralTolerance: 22,
  landmarkWindow: 5
})

const REQUIRED = {
  squat: [11, 12, 23, 24, 25, 26, 27, 28],
  pushup: [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
}

const PRIORITY = { good: 0, neutral: 1, warning: 2, urgent: 3 }

export function angle(a, b, c) {
  if (![a, b, c].every(point => point && Number.isFinite(point.x) && Number.isFinite(point.y))) return null
  const ab = { x: a.x - b.x, y: a.y - b.y, z: (a.z || 0) - (b.z || 0) }
  const cb = { x: c.x - b.x, y: c.y - b.y, z: (c.z || 0) - (b.z || 0) }
  const dot = ab.x * cb.x + ab.y * cb.y + ab.z * cb.z
  const norm = Math.hypot(ab.x, ab.y, ab.z) * Math.hypot(cb.x, cb.y, cb.z)
  return norm > 0 ? Math.acos(Math.max(-1, Math.min(1, dot / norm))) * 180 / Math.PI : null
}

export class PoseCoachEngine {
  constructor(now = () => performance.now()) {
    this.now = now
    this.exercise = 'squat'
    this.reset()
  }

  reset() {
    this.windows = new Map()
    this.state = 'up'
    this.stateSince = this.now()
    this.reps = 0
    this.lastConfidence = 0
    this.currentMessage = { text: '请后退，确保全身入镜', level: 'urgent' }
    this.messageSince = this.now()
    this.candidate = null
    this.candidateSince = this.now()
  }

  setExercise(exercise) {
    if (!['squat', 'pushup'].includes(exercise) || exercise === this.exercise) return
    this.exercise = exercise
    this.reset()
  }

  smooth(index, point) {
    if (!point) return null
    const window = this.windows.get(index) || []
    window.push({ x: point.x, y: point.y, z: point.z || 0 })
    if (window.length > CONFIG.landmarkWindow) window.shift()
    this.windows.set(index, window)
    return {
      x: window.reduce((sum, item) => sum + item.x, 0) / window.length,
      y: window.reduce((sum, item) => sum + item.y, 0) / window.length,
      z: window.reduce((sum, item) => sum + item.z, 0) / window.length
    }
  }

  validate(landmarks) {
    if (!Array.isArray(landmarks)) return { valid: false, confidence: 0 }
    const required = REQUIRED[this.exercise]
    const points = required.map(index => landmarks[index])
    const valid = points.every(point => point &&
      (point.visibility ?? 0) >= CONFIG.visibility &&
      Number.isFinite(point.x) && Number.isFinite(point.y) &&
      point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1)
    const confidence = points.length
      ? points.reduce((sum, point) => sum + (point?.visibility || 0), 0) / points.length
      : 0
    return { valid, confidence }
  }

  setMessage(text, level = 'neutral') {
    const now = this.now()
    if (text === this.currentMessage.text) {
      this.candidate = null
      return this.currentMessage
    }
    const next = { text, level }
    const urgentOverride = PRIORITY[level] > PRIORITY[this.currentMessage.level] && level === 'urgent'
    if (urgentOverride) {
      this.currentMessage = next
      this.messageSince = now
      this.candidate = null
      return next
    }
    if (!this.candidate || this.candidate.text !== text) {
      this.candidate = next
      this.candidateSince = now
      return this.currentMessage
    }
    const stable = now - this.candidateSince >= CONFIG.candidateStableMs
    const visibleLongEnough = now - this.messageSince >= CONFIG.minimumMessageMs
    if (stable && visibleLongEnough) {
      this.currentMessage = this.candidate
      this.messageSince = now
      this.candidate = null
    }
    return this.currentMessage
  }

  transition(nextState, now) {
    if (this.state === nextState) return false
    const elapsed = now - this.stateSince
    if (elapsed < CONFIG.minimumStateMs) return false
    this.state = nextState
    this.stateSince = now
    return true
  }

  process(landmarks) {
    const now = this.now()
    const { valid, confidence } = this.validate(landmarks)
    if (!valid) {
      // Do not allow missing/partial frames to bridge a rep cycle.
      this.state = 'up'
      this.stateSince = now
      this.setMessage('请后退，确保全身入镜', 'urgent')
      return { valid: false, reps: this.reps, confidence, message: this.currentMessage, score: 0 }
    }
    this.lastConfidence = confidence
    const point = index => this.smooth(index, landmarks[index])
    let score = 100
    let text = '姿势良好，保持稳定'
    let level = 'good'

    if (this.exercise === 'squat') {
      const left = angle(point(23), point(25), point(27))
      const right = angle(point(24), point(26), point(28))
      if (left === null || right === null) {
        return { valid: false, reps: this.reps, confidence, message: this.currentMessage, score: 0 }
      }
      const average = (left + right) / 2
      if (Math.abs(left - right) > CONFIG.bilateralTolerance) {
        text = '请保持左右腿动作对称'; level = 'warning'; score -= 15
      }
      if (average < 78) { text = '下蹲幅度过深，请控制幅度'; level = 'warning'; score -= 20 }
      else if (average > CONFIG.squatReturnUp) { text = '站立稳定后开始下一次'; level = 'neutral'; score -= 5 }
      else if (average > CONFIG.squatEnterDown) { text = '下蹲深度不足'; level = 'warning'; score -= 10 }
      else if (level !== 'warning') { text = '深度到位，继续保持'; level = 'good' }

      if (average <= CONFIG.squatEnterDown && this.state === 'up') {
        this.transition('down', now)
      } else if (average >= CONFIG.squatReturnUp && this.state === 'down') {
        if (this.transition('up', now)) this.reps += 1
      }
    } else {
      const left = angle(point(11), point(13), point(15))
      const right = angle(point(12), point(14), point(16))
      const leftHip = angle(point(11), point(23), point(25))
      const rightHip = angle(point(12), point(24), point(26))
      if ([left, right, leftHip, rightHip].some(value => value === null)) {
        return { valid: false, reps: this.reps, confidence, message: this.currentMessage, score: 0 }
      }
      const elbow = (left + right) / 2
      const bodyLine = Math.min(leftHip, rightHip)
      if (bodyLine < 150) { text = '收紧核心，保持身体平直'; level = 'warning'; score -= 20 }
      else if (elbow <= CONFIG.pushupEnterDown) { text = '下落幅度到位'; level = 'good'; score = 95 }
      else if (elbow >= CONFIG.pushupReturnUp) { text = '手臂伸直，准备下一次'; level = 'neutral' }
      else { text = '继续下落，保持身体平直'; level = 'warning'; score = 88 }

      if (elbow <= CONFIG.pushupEnterDown && this.state === 'up') {
        this.transition('down', now)
      } else if (elbow >= CONFIG.pushupReturnUp && this.state === 'down') {
        if (this.transition('up', now)) this.reps += 1
      }
    }

    const message = this.setMessage(text, level)
    return { valid: true, reps: this.reps, confidence, message, score: Math.max(0, score) }
  }
}

export const POSE_COACH_CONFIG = CONFIG
