# PoseCoach-Home

基于 **Vue 3 + JavaScript + Node.js + MySQL + MediaPipe** 的居家健身动作纠正系统。

## 系统功能

- MediaPipe 实时人体姿态捕捉和骨骼渲染
- JavaScript 关节角度计算、状态机计数和滑动窗口平滑
- 深蹲、俯卧撑动作标准度评估与文字纠错
- 用户注册登录、个人身体数据管理
- 训练记录保存与 ECharts 历史趋势统计
- 每日打卡积分和排行榜
- 管理员用户查询和动作参数配置

## 技术栈

| 层级 | 技术 |
|---|---|
| 前端 | Vue 3、Vue Router、Vite、ECharts |
| 姿态识别 | MediaPipe Pose、Canvas |
| 后端 | Node.js、Express、JWT |
| 数据库 | MySQL |

## 本地运行

### 1. 环境要求

- Node.js 18 或更高版本
- MySQL 8.0 或更高版本

### 2. 安装依赖

```bash
npm install
npm --prefix client install
```

### 3. 初始化数据库

在 MySQL 中执行：

```bash
mysql -u root -p < server/sql/schema.sql
```

复制��境变量示例：

```bash
cp server/.env.example server/.env
```

然后修改 `server/.env` 中的数据库账号、密码及 JWT 密钥。

### 4. 初始化种子数据

```bash
npm run seed
```

默认管理员账号：`admin`，密码：`123456`。

生产环境部署前请立即修改该密码。

### 5. 启动开发环境

```bash
npm run dev
```

- 前端地址：<http://localhost:5173>
- 后端地址：<http://localhost:3000>
- 健康检查：<http://localhost:3000/api/health>

## 生产构建

```bash
npm run build
npm start
```

构建后的前端文件由 Node.js 服务托管，访问 <http://localhost:3000>。

## 目录结构

```text
client/             Vue 前端
server/src/         Express 后端和种子脚本
server/sql/         MySQL 建表脚本
```

## 注意事项

- 浏览器摄像头通常要求 HTTPS 或 localhost 安全上下文。
- 姿态识别准确性受光照、摄像头高度、人物距离和服装影响。
- 系统返回的纠错建议不能替代专业康复或医疗指导。
