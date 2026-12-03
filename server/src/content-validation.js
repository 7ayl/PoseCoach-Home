function validatePost(content, imageUrl) {
  if (!content || content.length > 2000) return { valid: false, message: '动态内容须为 1–2000 个字符' };
  if (imageUrl && (typeof imageUrl !== 'string' || !/^\/api\/uploads\/community\/[a-f0-9]{32}\.(jpg|png|webp)$/.test(imageUrl))) {
    return { valid: false, message: '动态图片地址无效' };
  }
  return { valid: true };
}

function validateVideo(input = {}) {
  const title = String(input.title || '').trim();
  const category = String(input.category || '').trim();
  const description = String(input.description || '').trim();
  const durationSeconds = Number.parseInt(input.durationSeconds, 10);
  const exerciseId = input.exerciseId ? Number.parseInt(input.exerciseId, 10) : null;
  if (!title || title.length > 120) return { valid: false, message: '标题须为 1–120 个字符' };
  if (!category || category.length > 60) return { valid: false, message: '分类须为 1–60 个字符' };
  if (description.length > 2000) return { valid: false, message: '视频说明最多 2000 个字符' };
  if (!Number.isInteger(durationSeconds) || durationSeconds < 0 || durationSeconds > 86400) return { valid: false, message: '视频时长须为 0–86400 秒' };
  if (exerciseId !== null && (!Number.isInteger(exerciseId) || exerciseId < 1)) return { valid: false, message: '动作关联 ID 无效' };
  return { valid: true, title, category, description, durationSeconds, exerciseId };
}

module.exports = { validatePost, validateVideo };
