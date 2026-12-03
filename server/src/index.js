const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { createContentRouter } = require('./content');

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'posecoach',
  waitForConnections: true,
  connectionLimit: 10
});

const signToken = (user) => jwt.sign(
  { id: user.id, username: user.username, role: user.role },
  process.env.JWT_SECRET || 'dev-secret',
  { expiresIn: '7d' }
);

function auth(requiredRole) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: '请先登录' });
    try {
      req.user = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret');
      if (requiredRole && req.user.role !== requiredRole) {
        return res.status(403).json({ message: '没有管理员权限' });
      }
      next();
    } catch {
      return res.status(401).json({ message: '登录已失效' });
    }
  };
}

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const { username, password, heightCm, weightKg } = req.body;
    if (!/^.{3,50}$/.test(username || '') || !/^.{6,}$/.test(password || '')) {
      return res.status(400).json({ message: '用户名至少3位，密码至少6位' });
    }
    const [exists] = await pool.execute('SELECT id FROM users WHERE username=?', [username]);
    if (exists.length) return res.status(409).json({ message: '用户名已存在' });
    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await pool.execute(
      'INSERT INTO users (username,password_hash,height_cm,weight_kg) VALUES (?,?,?,?)',
      [username, passwordHash, heightCm || null, weightKg || null]
    );
    await pool.execute('INSERT INTO user_preferences (user_id) VALUES (?)', [result.insertId]);
    const user = { id: result.insertId, username, role: 'user' };
    res.status(201).json({ token: signToken(user), user });
  } catch (error) { next(error); }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { username, password } = req.body;
    const [rows] = await pool.execute(
      'SELECT id,username,password_hash,role FROM users WHERE username=?', [username]
    );
    if (!rows.length || !(await bcrypt.compare(password, rows[0].password_hash))) {
      return res.status(401).json({ message: '用户名或密码错误' });
    }
    const user = { id: rows[0].id, username: rows[0].username, role: rows[0].role };
    res.json({ token: signToken(user), user });
  } catch (error) { next(error); }
});

app.get('/api/profile', auth(), async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      'SELECT id,username,role,height_cm,weight_kg,created_at FROM users WHERE id=?', [req.user.id]
    );
    res.json(rows[0]);
  } catch (error) { next(error); }
});

app.put('/api/profile', auth(), async (req, res, next) => {
  try {
    await pool.execute(
      'UPDATE users SET height_cm=?,weight_kg=? WHERE id=?',
      [req.body.heightCm || null, req.body.weightKg || null, req.user.id]
    );
    res.json({ message: '身体数据已更新' });
  } catch (error) { next(error); }
});

app.get('/api/preferences', auth(), async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      'SELECT face_mask_enabled FROM user_preferences WHERE user_id=?', [req.user.id]
    );
    res.json({ faceMaskEnabled: Boolean(rows[0]?.face_mask_enabled) });
  } catch (error) { next(error); }
});

app.put('/api/preferences', auth(), async (req, res, next) => {
  try {
    await pool.execute(
      'INSERT INTO user_preferences (user_id,face_mask_enabled) VALUES (?,?) ON DUPLICATE KEY UPDATE face_mask_enabled=VALUES(face_mask_enabled)',
      [req.user.id, req.body.faceMaskEnabled ? 1 : 0]
    );
    res.json({ faceMaskEnabled: Boolean(req.body.faceMaskEnabled) });
  } catch (error) { next(error); }
});

app.get('/api/exercises', async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM exercises WHERE enabled=1 ORDER BY id');
    res.json(rows);
  } catch (error) { next(error); }
});

app.post('/api/records', auth(), async (req, res, next) => {
  try {
    const { exerciseId, durationSeconds, reps, qualityScore, feedbackSummary } = req.body;
    const [result] = await pool.execute(
      'INSERT INTO training_records (user_id,exercise_id,duration_seconds,reps,quality_score,feedback_summary) VALUES (?,?,?,?,?,?)',
      [req.user.id, exerciseId || null, durationSeconds || 0, reps || 0, qualityScore || 0, feedbackSummary || '']
    );
    res.status(201).json({ id: result.insertId });
  } catch (error) { next(error); }
});

app.get('/api/records', auth(), async (req, res, next) => {
  try {
    const [rows] = await pool.execute(`
      SELECT r.*, e.name AS exercise_name
      FROM training_records r LEFT JOIN exercises e ON e.id=r.exercise_id
      WHERE r.user_id=? ORDER BY r.created_at DESC LIMIT 100`, [req.user.id]);
    res.json(rows);
  } catch (error) { next(error); }
});

app.get('/api/stats', auth(), async (req, res, next) => {
  try {
    const [summary] = await pool.execute(`
      SELECT COUNT(*) AS sessions, COALESCE(SUM(duration_seconds),0) AS duration,
             COALESCE(SUM(reps),0) AS reps, COALESCE(AVG(quality_score),0) AS quality
      FROM training_records WHERE user_id=?`, [req.user.id]);
    const [trend] = await pool.execute(`
      SELECT DATE(created_at) AS date, COUNT(*) AS sessions,
             SUM(duration_seconds) AS duration, AVG(quality_score) AS quality
      FROM training_records WHERE user_id=? AND created_at>=DATE_SUB(CURDATE(), INTERVAL 14 DAY)
      GROUP BY DATE(created_at) ORDER BY date`, [req.user.id]);
    res.json({ summary: summary[0], trend });
  } catch (error) { next(error); }
});

app.post('/api/check-in', auth(), async (req, res, next) => {
  try {
    await pool.execute(
      'INSERT IGNORE INTO check_ins (user_id,check_in_date,points) VALUES (?,CURDATE(),1)', [req.user.id]
    );
    res.json({ message: '今日打卡成功' });
  } catch (error) { next(error); }
});

app.get('/api/ranking', auth(), async (req, res, next) => {
  try {
    const [rows] = await pool.execute(`
      SELECT u.username, SUM(c.points) AS points, COUNT(c.id) AS days
      FROM check_ins c JOIN users u ON u.id=c.user_id
      GROUP BY u.id,u.username ORDER BY points DESC, days DESC LIMIT 20`);
    res.json(rows);
  } catch (error) { next(error); }
});

app.use('/api', createContentRouter({ pool, auth }));

app.get('/api/admin/exercises', auth('admin'), async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM exercises ORDER BY id');
    res.json(rows);
  } catch (error) { next(error); }
});

app.put('/api/admin/exercises/:id', auth('admin'), async (req, res, next) => {
  try {
    await pool.execute(
      'UPDATE exercises SET name=?,description=?,duration_target=?,rep_target=?,enabled=?,thresholds=? WHERE id=?',
      [req.body.name, req.body.description, req.body.durationTarget, req.body.repTarget,
       req.body.enabled ? 1 : 0, JSON.stringify(req.body.thresholds || {}), req.params.id]
    );
    res.json({ message: '动作配置已保存' });
  } catch (error) { next(error); }
});

app.get('/api/admin/users', auth('admin'), async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      'SELECT id,username,role,height_cm,weight_kg,created_at FROM users ORDER BY id DESC'
    );
    res.json(rows);
  } catch (error) { next(error); }
});

const clientDist = path.join(__dirname, '../../client/dist');
app.use(express.static(clientDist));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(clientDist, 'index.html'), error => error && next(error));
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(error.status || 500).json({ message: error.status ? error.message : '服务器内部错误' });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`PoseCoach API running at http://localhost:${port}`));
