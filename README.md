# PoseCoach-Home

基于 Vue 3、JavaScript、Node.js 和 MediaPipe 的居家健身动作纠正系统。

## 功能

- 摄像头实时人体姿态捕捉与骨骼渲染
- 深蹲、俯卧撑关节角度评估与实时纠错
- 滑动窗口平滑、状态机计数和完成度评分
- 用户注册登录、训练记录、打卡排行榜
- ECharts 训练趋势统计与管理员配置

## 快速开始

1. 安装依赖：`npm install && npm --prefix client install`
2. 复制 `server/.env.example` 为 `server/.env`，配置 MySQL。
3. 执行 `server/sql/schema.sql` 创建数据库。
4. 执行 `npm run seed` 初始化管理员和动作配置。
5. 运行 `npm run dev`。

前端地址：<http://localhost:5173>  
后端地址：<http://localhost:3000>

默认管理员：`admin` / `123456`（生产环境请立即修改）。
