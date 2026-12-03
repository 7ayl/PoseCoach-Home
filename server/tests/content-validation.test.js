const test = require('node:test');
const assert = require('node:assert/strict');
const { validatePost, validateVideo } = require('../src/content-validation');

test('post validation accepts text and an owned-upload URL', () => {
  assert.equal(validatePost('今天完成训练！', '/api/uploads/community/0123456789abcdef0123456789abcdef.jpg').valid, true);
});

test('post validation rejects empty text and arbitrary image URLs', () => {
  assert.equal(validatePost('   ').valid, false);
  assert.equal(validatePost('内容', 'https://example.com/image.jpg').valid, false);
});

test('video metadata accepts valid records and optional linked exercise', () => {
  const result = validateVideo({ title: '深蹲教学', category: '下肢', durationSeconds: '90', exerciseId: '1' });
  assert.equal(result.valid, true);
  assert.equal(result.exerciseId, 1);
});

test('video metadata rejects invalid title, category, length and exercise identifiers', () => {
  assert.equal(validateVideo({ category: '力量', durationSeconds: 30 }).valid, false);
  assert.equal(validateVideo({ title: '教学', category: '力量', durationSeconds: 86401 }).valid, false);
  assert.equal(validateVideo({ title: '教学', category: '力量', durationSeconds: 30, exerciseId: '-1' }).valid, false);
});
