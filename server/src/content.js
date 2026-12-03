const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { validatePost, validateVideo } = require('./content-validation');

const IMAGE_TYPES = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp']
]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

function createContentRouter({ pool, auth }) {
  const router = express.Router();
  const uploadRoot = path.join(__dirname, '../uploads');
  const imageRoot = path.join(uploadRoot, 'community');
  const videoRoot = path.join(uploadRoot, 'videos');
  fs.mkdirSync(imageRoot, { recursive: true });
  fs.mkdirSync(videoRoot, { recursive: true });

  router.use('/uploads', express.static(uploadRoot, { fallthrough: false, maxAge: '1d' }));

  router.get('/community/posts', async (req, res, next) => {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(20, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
      const [items] = await pool.execute(`
        SELECT p.id,p.user_id,p.content,p.image_url,p.created_at,u.username,
          (SELECT COUNT(*) FROM post_likes l WHERE l.post_id=p.id) AS likes_count,
          (SELECT COUNT(*) FROM post_comments c WHERE c.post_id=p.id) AS comments_count
        FROM community_posts p JOIN users u ON u.id=p.user_id
        ORDER BY p.created_at DESC LIMIT ? OFFSET ?`, [limit, (page - 1) * limit]);
      const [count] = await pool.execute('SELECT COUNT(*) AS total FROM community_posts');
      res.json({ items, page, limit, total: count[0].total });
    } catch (error) { next(error); }
  });

  router.post('/community/images', auth(), express.raw({ type: [...IMAGE_TYPES.keys()], limit: MAX_IMAGE_BYTES }), (req, res, next) => {
    try {
      const extension = IMAGE_TYPES.get(req.get('content-type')?.split(';')[0].trim().toLowerCase());
      if (!extension || !req.body?.length) return res.status(400).json({ message: '请上传 JPG、PNG 或 WebP 图片' });
      const filename = `${crypto.randomBytes(16).toString('hex')}${extension}`;
      fs.writeFileSync(path.join(imageRoot, filename), req.body, { flag: 'wx' });
      res.status(201).json({ imageUrl: `/api/uploads/community/${filename}` });
    } catch (error) { next(error); }
  });

  router.post('/community/posts', auth(), async (req, res, next) => {
    try {
      const content = String(req.body.content || '').trim();
      const imageUrl = req.body.imageUrl ? String(req.body.imageUrl) : null;
      const validation = validatePost(content, imageUrl);
      if (!validation.valid) return res.status(400).json({ message: validation.message });
      const [result] = await pool.execute(
        'INSERT INTO community_posts (user_id,content,image_url) VALUES (?,?,?)',
        [req.user.id, content, imageUrl]
      );
      res.status(201).json({ id: result.insertId });
    } catch (error) { next(error); }
  });

  router.get('/community/posts/:id/comments', async (req, res, next) => {
    try {
      const [rows] = await pool.execute(`
        SELECT c.id,c.post_id,c.user_id,c.content,c.created_at,u.username
        FROM post_comments c JOIN users u ON u.id=c.user_id
        WHERE c.post_id=? ORDER BY c.created_at ASC LIMIT 200`, [req.params.id]);
      res.json(rows);
    } catch (error) { next(error); }
  });

  router.post('/community/posts/:id/comments', auth(), async (req, res, next) => {
    try {
      const content = String(req.body.content || '').trim();
      if (!content || content.length > 1000) return res.status(400).json({ message: '评论须为 1–1000 个字符' });
      const [result] = await pool.execute(
        'INSERT INTO post_comments (post_id,user_id,content) VALUES (?,?,?)',
        [req.params.id, req.user.id, content]
      );
      res.status(201).json({ id: result.insertId });
    } catch (error) { next(error); }
  });

  router.put('/community/posts/:id/like', auth(), async (req, res, next) => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [posts] = await connection.execute('SELECT id FROM community_posts WHERE id=? FOR UPDATE', [req.params.id]);
      if (!posts.length) {
        await connection.rollback();
        return res.status(404).json({ message: '动态不存在' });
      }
      const [existing] = await connection.execute('SELECT user_id FROM post_likes WHERE post_id=? AND user_id=?', [req.params.id, req.user.id]);
      if (existing.length) await connection.execute('DELETE FROM post_likes WHERE post_id=? AND user_id=?', [req.params.id, req.user.id]);
      else await connection.execute('INSERT INTO post_likes (post_id,user_id) VALUES (?,?)', [req.params.id, req.user.id]);
      const [counts] = await connection.execute('SELECT COUNT(*) AS likes FROM post_likes WHERE post_id=?', [req.params.id]);
      await connection.commit();
      res.json({ liked: !existing.length, likes: counts[0].likes });
    } catch (error) {
      await connection.rollback();
      next(error);
    } finally { connection.release(); }
  });

  router.delete('/community/posts/:id', auth(), async (req, res, next) => {
    try {
      const [rows] = await pool.execute('SELECT user_id,image_url FROM community_posts WHERE id=?', [req.params.id]);
      if (!rows.length) return res.status(404).json({ message: '动态不存在' });
      if (String(rows[0].user_id) !== String(req.user.id) && req.user.role !== 'admin') {
        return res.status(403).json({ message: '只能删除自己的动态' });
      }
      await pool.execute('DELETE FROM community_posts WHERE id=?', [req.params.id]);
      removeOwnedUpload(rows[0].image_url, imageRoot);
      res.json({ message: '动态已删除' });
    } catch (error) { next(error); }
  });

  router.get('/videos', async (req, res, next) => {
    try {
      const category = String(req.query.category || '').trim();
      const [rows] = await pool.execute(`
        SELECT id,title,description,category,duration_seconds,video_url,cover_url,exercise_id,created_at
        FROM training_videos WHERE enabled=1 AND (?='' OR category=?)
        ORDER BY created_at DESC LIMIT 100`, [category, category]);
      res.json(rows);
    } catch (error) { next(error); }
  });

  router.get('/admin/videos', auth('admin'), async (req, res, next) => {
    try {
      const [rows] = await pool.execute('SELECT * FROM training_videos ORDER BY created_at DESC LIMIT 200');
      res.json(rows);
    } catch (error) { next(error); }
  });

  router.post('/admin/videos/upload', auth('admin'), express.raw({ type: 'video/mp4', limit: MAX_VIDEO_BYTES }), async (req, res, next) => {
    let filename;
    try {
      const validation = validateVideo(req.query);
      if (!validation.valid) return res.status(400).json({ message: validation.message });
      if (req.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'video/mp4' || !req.body?.length) {
        return res.status(400).json({ message: '请上传 MP4 视频文件' });
      }
      filename = `${crypto.randomBytes(16).toString('hex')}.mp4`;
      const diskPath = path.join(videoRoot, filename);
      fs.writeFileSync(diskPath, req.body, { flag: 'wx' });
      const videoUrl = `/api/uploads/videos/${filename}`;
      const [result] = await pool.execute(`
        INSERT INTO training_videos (title,description,category,duration_seconds,video_url,cover_url,exercise_id,enabled,created_by)
        VALUES (?,?,?,?,?,NULL,?,1,?)`,
      [validation.title, validation.description, validation.category, validation.durationSeconds, videoUrl, validation.exerciseId, req.user.id]);
      res.status(201).json({ id: result.insertId, videoUrl });
    } catch (error) {
      if (filename) fs.rm(path.join(videoRoot, filename), { force: true }, () => {});
      next(error);
    }
  });

  router.put('/admin/videos/:id', auth('admin'), async (req, res, next) => {
    try {
      const title = String(req.body.title || '').trim();
      const category = String(req.body.category || '').trim();
      const description = String(req.body.description || '').trim();
      const duration = Number(req.body.durationSeconds);
      const exerciseId = req.body.exerciseId ? Number(req.body.exerciseId) : null;
      if (!title || title.length > 120 || !category || category.length > 60 || description.length > 2000 || !Number.isInteger(duration) || duration < 0 || duration > 86400) {
        return res.status(400).json({ message: '视频字段无效' });
      }
      if (exerciseId !== null && (!Number.isInteger(exerciseId) || exerciseId < 1)) return res.status(400).json({ message: '动作关联 ID 无效' });
      const [result] = await pool.execute(
        'UPDATE training_videos SET title=?,description=?,category=?,duration_seconds=?,exercise_id=?,enabled=? WHERE id=?',
        [title, description, category, duration, exerciseId, req.body.enabled ? 1 : 0, req.params.id]
      );
      if (!result.affectedRows) return res.status(404).json({ message: '视频不存在' });
      res.json({ message: '视频信息已更新' });
    } catch (error) { next(error); }
  });

  router.delete('/admin/videos/:id', auth('admin'), async (req, res, next) => {
    try {
      const [rows] = await pool.execute('SELECT video_url FROM training_videos WHERE id=?', [req.params.id]);
      if (!rows.length) return res.status(404).json({ message: '视频不存在' });
      await pool.execute('DELETE FROM training_videos WHERE id=?', [req.params.id]);
      removeOwnedUpload(rows[0].video_url, videoRoot);
      res.json({ message: '视频已删除' });
    } catch (error) { next(error); }
  });

  return router;
}

function removeOwnedUpload(url, root) {
  if (!url) return;
  const filename = path.basename(String(url));
  fs.rm(path.join(root, filename), { force: true }, () => {});
}

module.exports = { createContentRouter };
