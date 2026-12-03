import test from 'node:test'
import assert from 'node:assert/strict'
import { angle, PoseCoachEngine } from '../src/poseCoach.js'

function landmarks(kneeAngle, visibility = 0.95) {
  const points = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility }))
  // side-on synthetic skeleton; rotate the shin around the knee to create the requested included angle.
  points[23] = { x: 0.4, y: 0.35, z: 0, visibility }
  points[25] = { x: 0.4, y: 0.55, z: 0, visibility }
  points[27] = { x: 0.4 + Math.sin((180-kneeAngle)*Math.PI/180)*0.2, y: 0.55 + Math.cos((180-kneeAngle)*Math.PI/180)*0.2, z: 0, visibility }
  points[24] = { x: 0.6, y: 0.35, z: 0, visibility }
  points[26] = { x: 0.6, y: 0.55, z: 0, visibility }
  points[28] = { x: 0.6 + Math.sin((180-kneeAngle)*Math.PI/180)*0.2, y: 0.55 + Math.cos((180-kneeAngle)*Math.PI/180)*0.2, z: 0, visibility }
  return points
}

test('angle computes an included angle and safely rejects missing points', () => {
  assert.equal(Math.round(angle({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 })), 90)
  assert.equal(angle(null, {}, {}), null)
})

test('partial body and out-of-frame landmarks are invalid', () => {
  let now = 0
  const engine = new PoseCoachEngine(() => now)
  const half = landmarks(175)
  half[28].visibility = 0.2
  assert.equal(engine.process(half).valid, false)
  const outside = landmarks(175)
  outside[27].x = 1.2
  assert.equal(engine.process(outside).valid, false)
  assert.equal(engine.reps, 0)
})

test('squat counts only after stable depth and return with hysteresis', () => {
  let now = 0
  const engine = new PoseCoachEngine(() => now)
  engine.process(landmarks(175))
  now += 350
  engine.process(landmarks(175))
  now += 50
  engine.process(landmarks(95))
  now += 320
  engine.process(landmarks(95))
  assert.equal(engine.reps, 0)
  now += 50
  engine.process(landmarks(170))
  now += 320
  engine.process(landmarks(170))
  assert.equal(engine.reps, 1)
})

test('switching exercise clears smoothing, counter and state', () => {
  let now = 0
  const engine = new PoseCoachEngine(() => now)
  engine.reps = 3
  engine.smooth(24, { x: 0.2, y: 0.2 })
  engine.setExercise('pushup')
  assert.equal(engine.reps, 0)
  assert.equal(engine.windows.size, 0)
})

test('urgent full-body feedback overrides immediately; ordinary feedback is debounced', () => {
  let now = 0
  const engine = new PoseCoachEngine(() => now)
  engine.currentMessage = { text: '姿势良好', level: 'good' }
  engine.messageSince = 0
  const urgent = engine.setMessage('请后退，确保全身入镜', 'urgent')
  assert.match(urgent.text, /全身入镜/)
  engine.currentMessage = { text: '提示 A', level: 'neutral' }
  engine.messageSince = now
  engine.setMessage('提示 B', 'warning')
  now += 300
  engine.setMessage('提示 B', 'warning')
  assert.equal(engine.currentMessage.text, '提示 A')
  now += 600
  engine.setMessage('提示 B', 'warning')
  assert.equal(engine.currentMessage.text, '提示 B')
})
