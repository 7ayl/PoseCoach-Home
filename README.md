# PoseCoach-Home

基于 Vue 3、JavaScript、Node.js、MySQL 和 MediaPipe 的居家健身动作纠正系统。

## 启动

```bash
npm install
npm --prefix client install
cp server/.env.example server/.env
# 在 MySQL 中执行 server/sql/schema.sql
npm run seed
npm run dev
```

- 前端：<http://localhost:5173>
- 后端：<http://localhost:3000/api/health>
- 默认管理员：`admin / 123456`

生产环境部署前请修改 JWT_SECRET 和默认管理员密码。
