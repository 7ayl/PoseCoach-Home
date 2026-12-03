const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function seed() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'posecoach', multipleStatements: true
  });
  const passwordHash = await bcrypt.hash('123456', 10);
  await pool.execute(
    "INSERT IGNORE INTO users (username,password_hash,role) VALUES ('admin',?, 'admin')",
    [passwordHash]
  );
  const [admin] = await pool.execute("SELECT id FROM users WHERE username='admin'");
  await pool.execute('INSERT IGNORE INTO user_preferences (user_id) VALUES (?)', [admin[0].id]);

  const exercises = [
    ['深蹲', 'squat', '保持脊柱中立，膝盖与脚尖方向一致。', 10, 12,
      { kneeStraight: 165, kneeSquat: 100, hipSquat: 105, kneeValgus: 12 }],
    ['俯卧撑', 'pushup', '身体保持一条直线，控制手肘角度。', 10, 10,
      { elbowStraight: 160, elbowBent: 90, hipDrop: 155 }]
  ];
  for (const [name, slug, description, duration, reps, thresholds] of exercises) {
    await pool.execute(`INSERT IGNORE INTO exercises
      (name,slug,description,duration_target,rep_target,thresholds) VALUES (?,?,?,?,?,?)`,
      [name, slug, description, duration, reps, JSON.stringify(thresholds)]
    );
  }
  console.log('Seed completed: admin / 123456');
  await pool.end();
}
seed().catch((error) => { console.error(error); process.exit(1); });
