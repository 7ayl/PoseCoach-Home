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
| 包管理 | pnpm |

## 本地运行

### 1. 环境要求

- Node.js 18 或更高版本
- MySQL 8.0 或更高版本
- pnpm（推荐 9 或 10，本文以 pnpm 10 为例）

安装 pnpm：

```bash
npm install -g pnpm
pnpm -v
```

### 2. 安装依赖

在项目根目录执行：

```bash
pnpm install
pnpm --dir client install
```

> **pnpm 10 用户注意**：pnpm 10 默认会拦截依赖的 postinstall 脚本。安装完成后如果看到：
>
> ```text
> Ignored build scripts: esbuild, vue-demi.
> ```
>
> 需要进入 `client` 目录批准一次：
>
> ```bash
> cd client
> pnpm approve-builds
> ```
>
> 用空格选中 `esbuild` 和 `vue-demi`，回车确认，然后重新执行 `pnpm install`。
>
> 也可以在 `client/package.json` 中固定该配置：
>
> ```json
> {
>   "pnpm": {
>     "onlyBuiltDependencies": ["esbuild", "vue-demi"]
>   }
> }
> ```

### 3. 初始化数据库

在 MySQL 中执行：

```bash
mysql -u root -p < server/sql/schema.sql
```

复制环境变量示例（示例文件位于项目根目录）：

```bash
cp .env.example .env
```

然后修改**根目录**的 `.env`，填写数据库账号、密码及 JWT 密钥。示例：

```text
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=你的MySQL密码
DB_NAME=posecoach
JWT_SECRET=请替换为随机长字符串
```

> `.env` 已被 `.gitignore` 忽略，请勿提交到版本库。

### 4. 初始化种子数据

```bash
pnpm run seed
```

默认管理员账号：`admin`，密码：`123456`。

生产环境部署前请立即修改该密码。

### 5. 启动开发环境

```bash
pnpm run dev
```

- 前端地址：<http://localhost:5173>
- 后端地址：<http://localhost:3000>
- 健康检查：<http://localhost:3000/api/health>

## 生产构建

```bash
pnpm run build
pnpm start
```

构建后的前端文件由 Node.js 服务托管，访问 <http://localhost:3000>。

## 目录结构

```text
.env.example       环境变量示例（复制为根目录 .env）
pnpm-lock.yaml     根目录依赖锁文件
client/            Vue 前端
client/pnpm-lock.yaml
server/src/        Express 后端和种子脚本
server/sql/        MySQL 建表脚本
```

> 后端与种子脚本均从项目根目录读取 `.env`。

## 注意事项

- 浏览器摄像头通常要求 HTTPS 或 localhost 安全上下文。
- 姿态识别准确性受光照、摄像头高度、人物距离和服装影响。
- 系统返回的纠错建议不能替代专业康复或医疗指导。
- 请勿将 `.env`、`node_modules/`、`dist/` 提交到 Git。