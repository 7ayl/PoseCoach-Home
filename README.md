# PoseCoach-Home

Vue 3、JavaScript、Node.js、MySQL 与 MediaPipe Pose 的居家健身动作纠正系统。

## 启动

```bash
npm install
npm --prefix client install
cp server/.env.example server/.env
mysql -u root -p < server/sql/schema.sql
npm run seed
npm run dev
```

前端 <http://localhost:5173>；API <http://localhost:3000/api/health>。默认管理账号 `admin / 123456`，部署前请修改。

## 真机测试需求实现说明

### R1 提示稳定性（P0）

`client/src/poseCoach.js` 集中维护提示状态和参数：提示候选需稳定 **260 ms** 才可切换，普通提示至少展示 **800 ms**；全身不完整属于紧急提示，可立即覆盖。角度使用按关键点独立的 5 帧移动平均；更换动作会清空滤波、状态机和计数状态。可在 `POSE_COACH_CONFIG` 调整。

### R2 全身校验与动作周期（P0）

深蹲、俯卧撑分别校验肩、髋、膝、踝（俯卧撑另校验肘、腕）：每个必需点 `visibility >= 0.6` 且归一化坐标在画面范围内才处理。无效帧暂停评分并将状态机复位，不以默认角度补缺失点。深蹲采用屈膝 `<=108°`、站立 `>=158°` 滞回；俯卧撑采用肘角 `<=92°` 与 `>=158°`。状态切换最少间隔 **280 ms**，每次计数必须经历下蹲/下放后回到站立/伸展。具体阈值应基于本地摄��头和受试者姿态调试，不代表医疗诊断。

### R3 面部遮挡（P1）

训练页“遮挡面部”开关使用 MediaPipe 鼻尖、耳部附近关键点估计椭圆遮罩，绘制在视频与骨架之上；只影响最终画布，不影响送入 MediaPipe 的视频帧。登录用户偏好保存至 `user_preferences.face_mask_enabled`，未登录时保存在本机浏览器。升级既有数据库需执行一次 `server/sql/migrations/001_face_mask_enabled.sql`；新库已包含该列。

### 当前尚待完成（P2）

交流广场（动态/点赞/评论/管理员删除）与短视频内容管理/上传播放尚未实现；需求已记录，建议下一步实现。尚未在真实摄像头/多人样本上完成 10 次真人验收，自动化测试仅覆盖姿态算法单元场景，不能替代真人精度测试。

## 测试

```bash
npm run check
npm --prefix client test
npm run build
```

单元测试覆盖几何角度、全身/半身无效帧、画外关键点、深蹲完整周期、动作切换重置及提示优先级/防抖。真机验收请按需求文档分别测试：全身/半身、标准 10 次深蹲、浅蹲、轻微晃动、面部遮罩开关及重登偏好。摄像头需在 HTTPS 或 localhost 安全上下文授权。
