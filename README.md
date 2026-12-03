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

## R4 社区与 R5 教学视频

已有数据库执行增量迁移：

```bash
mysql -u root -p posecoach < server/sql/migrations/002_community_and_videos.sql
```

- `/community`：访客可浏览动态；登录用户可发文字/配图、点赞评论并删除自己的动态；管理员可删除任意动态。
- `/videos`：公开浏览和播放上架视频，可按分类筛选，关联训练动作可跳转训练页。
- `/admin/videos`：管理员上传 MP4（单文件最大 100 MB）、编辑描述/分类/关联动作、上下架及删除。图片上传支持 JPG/PNG/WebP，最大 5 MB。
- 媒体文件写入 `server/uploads/`，请确保存储目录持久化并做好备份。上传接口用 MIME 类型和大小校验；MP4/H.264 编码需由上传视频源保证，浏览器不能可靠地仅凭扩展名验证编码。

运行 `pnpm test` 检查后端语法和内容元数据校验测试；运行 `pnpm run build` 验证前端构建。请在 MySQL 配置完成后再进行接口集成测试与浏览器真机验收。
