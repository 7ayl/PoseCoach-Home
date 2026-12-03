# PoseCoach-Home

基于 **Vue 3 + JavaScript + Node.js + MySQL + MediaPipe** 的居家健身动作纠正系统，使用 pnpm 管理依赖。

## 启动

```bash
pnpm install
pnpm --dir client install
cp .env.example .env
# 编辑根目录 .env 后
mysql -u root -p < server/sql/schema.sql
pnpm run seed
pnpm run dev
```

前端地址 <http://localhost:5173>，API 健康检查 <http://localhost:3000/api/health>。默认管理员 `admin / 123456`，部署前请修改。

## 真机测试需求实现说明

### R1 提示稳定性（P0）

`client/src/poseCoach.js` 集中维护提示状态和参数：提示候选需稳定 **260 ms** 才可切换，普通提示至少展示 **800 ms**；全身不完整属于紧急提示，可立即覆盖。角度使用按关键点独立的 5 帧移动平均；更换动作会清空滤波、状态机和计数状态。可在 `POSE_COACH_CONFIG` 调整。

### R2 全身校验与动作周期（P0）

深蹲、俯卧撑分别校验肩、髋、膝、踝（俯卧撑另校验肘、腕）：每个必需点 `visibility >= 0.6` 且归一化坐标在画面范围内才处理。无效帧暂停评分并将状态机复位，不以默认角度补缺失点。深蹲采用屈膝 `<=108°`、站立 `>=158°` 滞回；俯卧撑采用肘角 `<=92°` 与 `>=158°`。状态切换最少间隔 **280 ms**，每次计数必须经历下蹲/下放后回到站立/伸展。具体阈值应基于本地摄像头和受试者姿态调试，不代表医疗诊断。

### R3 面部遮挡（P1）

训练页“遮挡面部”开关使用 MediaPipe 鼻尖、耳部附近关键点估计椭圆遮罩，绘制在视频与骨架之上；只影响最终画布，不影响送入 MediaPipe 的视频帧。登录用户偏好保存至 `user_preferences.face_mask_enabled`，未登录时保存在本机浏览器。升级既有数据库需执行一次 `server/sql/migrations/001_face_mask_enabled.sql`；新库已包含该列。

## R4 社区与 R5 教学视频

已有数据库执行增量迁移：

```bash
mysql -u root -p posecoach < server/sql/migrations/002_community_and_videos.sql
```

- `/community`：访客可浏览动态；登录用户可发文字/配图、点赞评论并删除自己的动态；管理员可删除任意动态。
- `/videos`：公开浏览和播放上架视频，可按分类筛选，关联训练动作可跳转训练页。
- `/admin/videos`：管理员上传 MP4（单文件最大 100 MB）、编辑描述/分类/关联动作、上下架及删除。图片上传支持 JPG/PNG/WebP，最大 5 MB。
- 媒体文件写入 `server/uploads/`，请确保存储目录持久化并做好备份。上传接口用 MIME 类型和大小校验；MP4/H.264 编码需由上传视频源保证，浏览器不能可靠地仅凭扩展名验证编码。

### 当前尚待完成

尚未在真实摄像头/多人样本上完成 10 次真人验收，自动化测试仅覆盖姿态算法单元场景和内容元数据校验，不能替代真人精度测试。

## 测试

```bash
pnpm run check
pnpm test
pnpm run build
```

单元测试覆盖几何角度、全身/半身无效帧、画外关键点、深蹲完整周期、动作切换重置及提示优先级/防抖。真机验收请按需求文档分别测试：全身/半身、标准 10 次深蹲、浅蹲、轻微晃动、面部遮罩开关及重登偏好。摄像头需在 HTTPS 或 localhost 安全上下文授权。