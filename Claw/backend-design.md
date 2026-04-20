# OpenClaw v5 MVP 后端技术方案

> 项目：龙虾AI - AIGC 营销系统 v2.0  
> 后端框架：Go + Gin  
> 生成时间：2026-04-19  
> 前端地址：`http://localhost:5174`  
> 后端地址：`http://localhost:3001`

---

## 一、系统架构总览

```
┌─────────────────────────────────────────────────────────┐
│  前端 React + TypeScript + Ant Design (localhost:5174)   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │ 内容生产工作台 │  │ 多平台发布中心 │  │ 账号矩阵管理  │   │
│  │ (iframe嵌入)  │  │   [MVP]      │  │   [MVP]      │   │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘   │
└─────────┼─────────────────┼─────────────────┼────────────┘
          │                 │                 │
          │ HTTP API        │ HTTP API        │ HTTP API
          ▼                 ▼                 ▼
┌──────────────────────────────────────────────────────────┐
│  Go + Gin 后端 (localhost:3001)                          │
│                                                          │
│  ┌────────────────────────────────────────────────────┐  │
│  │  模块A：AI 内容生成                                  │  │
│  │  • AI 文案生成（LLM API：OpenAI / 通义千问）         │  │
│  │  • AI 视频生成（Veo 3.1 via jiekou.ai）             │  │
│  └────────────────────────────────────────────────────┘  │
│  ┌────────────────────────────────────────────────────┐  │
│  │  模块B：小红书自动发布                                │  │
│  │  • Playwright 自动操作创作者平台发布图文/视频笔记      │  │
│  └────────────────────────────────────────────────────┘  │
│  ┌────────────────────────────────────────────────────┐  │
│  │  模块C：账号矩阵管理                                  │  │
│  │  • Playwright 扫码登录小红书                          │  │
│  │  • Cookie 持久化存储与有效性验证                       │  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
│           ┌──────────┬──────────┬──────────┐             │
│           ▼          ▼          ▼          ▼             │
│     Playwright   jiekou.ai   LLM API   文件存储          │
│     (Chromium)   (Veo 3.1)  (文案生成)  (Cookie JSON)    │
└──────────────────────────────────────────────────────────┘
```

---

## 二、前端现状分析

### 2.1 技术栈

| 项目 | 说明 |
|------|------|
| 项目名称 | `openclaw-mvp` |
| 框架 | React 18 + TypeScript + Vite 5 |
| UI 库 | Ant Design 5 |
| 状态管理 | Zustand 5 |
| 图表 | ECharts 5 |
| 路由 | React Router DOM v6 |
| 后端地址 | `http://localhost:3001`（硬编码在 Accounts 页面） |

### 2.2 三大 MVP 模块现状

| 模块 | 路由 | 后端对接状态 | 说明 |
|------|------|-------------|------|
| 内容生产工作台 | `/studio` | ❌ 纯 iframe | 通过 iframe 嵌入 `public/studio/index.html`，无后端 API |
| 多平台发布中心 | `/publish` | ✅ 已接通真实发布接口 | 兼容入口会跳转到 `studio#publish`，旧 `studio` 发布区已按账号逐个调用 `/api/xhs/publish`，仅以接口返回结果落记录 |
| 账号矩阵管理 | `/accounts` | ✅ 已对接 5 个 API | 已对接账号列表、扫码登录与 Cookie 验证等真实接口 |

### 2.3 当前前端主入口说明

- 当前 React 主应用已统一以 `/studio` 作为唯一主界面入口。
- 侧边栏菜单中的发布中心、账号矩阵、防封号、评论、看板、集群等入口，均切换为 `studio` 内部分区（`/studio#...`）。
- 历史路由 `/publish`、`/publish/logs`、`/accounts`、`/dashboard`、`/antiban`、`/comments`、`/cluster` 仍保留访问能力，但仅作为兼容跳转入口。
- `studio` 内部导航已与父级浏览器地址双向同步，支持刷新后保持所在分区。
- `studio` 中的账号矩阵管理已接入真实小红书扫码登录、二维码刷新、确认登录与 Cookie 验证接口；扫码成功后会同步更新发布中心候选账号。

### 2.4 前端已实现的 API 调用（Accounts 页面）

```typescript
const API_BASE = 'http://localhost:3001';

// 1. 获取扫码二维码
fetch(`${API_BASE}/api/xhs/login/start`, { method: 'POST', body: { platform: 'xiaohongshu' } })
// → { success: boolean, qr_image: string }

// 2. 刷新二维码
fetch(`${API_BASE}/api/xhs/login/refresh`, { method: 'POST' })
// → { success: boolean, qr_image: string }

// 3. 确认登录
fetch(`${API_BASE}/api/xhs/login/confirm`, { method: 'POST', body: { platform: 'xiaohongshu' } })
// → { success: boolean, status: 'logged_in', account: { id, nickname, xhs_id, avatar_url, fans_count, notes_count, likes_collected } }

// 4. 取消登录
fetch(`${API_BASE}/api/xhs/login/cancel`, { method: 'POST' })

// 5. 验证 Cookie
fetch(`${API_BASE}/api/xhs/accounts/${id}/verify`, { method: 'POST' })
// → { status: 'valid' | 'expired' }
```

### 2.4 前端待对接的 API（Publish 页面注释标注）

```typescript
// Publish/index.tsx 第82行注释：
// "后续对接后端 /api/ai/generate-content"

// Publish/index.tsx 第101行注释：
// "后续对接 /api/ai/generate-content + prompt"

// Publish/index.tsx 第130-146行：
// 发布操作目前用 setTimeout + 随机数据模拟
```

### 2.5 前端数据模型

```typescript
// 小红书账号
interface XhsAccount {
  id: string;
  platform: 'xiaohongshu';
  nickname: string;
  xhs_id: string;
  avatar_url: string;
  cookie_status: 'valid' | 'expiring' | 'expired' | 'unconfigured';
  cookie_last_check: string;
  fans_count: number;
  following_count: number;
  notes_count: number;
  likes_collected: number;
  group: string;
  bound_ip?: string;
  remark: string;
  health_score: number;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  daily_post_count: number;
  daily_post_limit: number;
  last_post_time?: string;
  violation_count: number;
  status: 'active' | 'warning' | 'banned' | 'inactive';
  created_at: string;
  updated_at: string;
}

// 待发布内容/素材
interface ContentItem {
  id: string;
  title: string;
  content_text: string;
  content_type: 'image' | 'video';
  media_urls: string[];
  cover_url: string;
  tags: string[];
  virtual_person_id?: string;
  virtual_person_name?: string;
  scene?: string;
  media_count?: number;
  status: 'draft' | 'ready' | 'published';
  created_at: string;
  updated_at: string;
}

// 发布记录
interface PublishLog {
  id: string;
  content_id: string;
  account_id: string;
  account_name: string;
  title: string;
  content_type: 'image' | 'video';
  cover_url: string;
  tags: string[];
  publish_status: 'pending' | 'scheduled' | 'publishing' | 'published' | 'failed';
  scheduled_time?: string;
  publish_time?: string;
  xhs_note_url?: string;
  error_message?: string;
  stats: NoteStats;
  created_at: string;
}

interface NoteStats {
  views: number;
  likes: number;
  collects: number;
  comments: number;
  shares: number;
  interaction_rate: number;
}
```

---

## 三、完整 API 接口清单

### 总览

| # | 端点 | 方法 | 模块 | 用途 |
|---|------|------|------|------|
| 1 | `/api/ai/generate-content` | POST | AI 内容生成 | AI 文案生成（标题+正文+标签） |
| 2 | `/api/ai/generate-video` | POST | AI 内容生成 | AI 视频生成（Veo 3.1 图转视频） |
| 3 | `/api/ai/video-task/:task_id` | GET | AI 内容生成 | 查询视频生成进度与结果 |
| 4 | `/api/xhs/publish` | POST | 小红书发布 | 发布图文/视频笔记到小红书 |
| 5 | `/api/xhs/login/start` | POST | 账号管理 | 获取扫码登录二维码 |
| 6 | `/api/xhs/login/refresh` | POST | 账号管理 | 刷新过期二维码 |
| 7 | `/api/xhs/login/confirm` | POST | 账号管理 | 确认扫码登录 |
| 8 | `/api/xhs/login/cancel` | POST | 账号管理 | 取消登录流程 |
| 9 | `/api/xhs/accounts/:id/verify` | POST | 账号管理 | 验证 Cookie 有效性 |

---

## 四、API 接口详细设计

### 4.1 `POST /api/ai/generate-content` — AI 文案生成

**用途**：根据素材信息 + 模板/自定义 Prompt，调用 LLM 生成适合小红书平台的标题、正文和话题标签。

**请求体**：

```json
{
  "platform": "xiaohongshu",
  "template": "种草推荐",
  "prompt": "",
  "scene": "美妆种草",
  "content_title": "粉底液合集素材"
}
```

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `platform` | string | 是 | 目标平台，当前仅 `xiaohongshu` |
| `template` | string | 是 | 模板名称：`种草推荐` / `教程攻略` / `探店测评` / `日常vlog` / `对比测评` / `custom` |
| `prompt` | string | 否 | `template=custom` 时的自定义生成要求 |
| `scene` | string | 否 | 素材场景（如：美妆种草、美食探店） |
| `content_title` | string | 否 | 素材标题 |

**响应体**：

```json
{
  "success": true,
  "title": "这个粉底液真的绝了！闺蜜们冲",
  "content": "姐妹们～今天给大家分享一个超级好用的宝贝！\n\n✨ 亮点1：颜值超高...",
  "tags": ["美妆", "粉底液", "种草", "必买清单"]
}
```

**实现逻辑**：

1. 根据 `platform` 获取平台规则（小红书：标题≤20字，正文≤1000字，标签≤10个）
2. 根据 `template` 构建 System Prompt（内置各模板的风格指令）
3. 调用 LLM API（OpenAI / 通义千问 / DeepSeek）
4. 解析返回内容，校验字数限制后返回

**LLM System Prompt 示例**（种草推荐模板）：

```
你是一位小红书爆款文案写手。请根据以下素材信息，生成一篇"种草推荐"风格的小红书笔记。

要求：
- 标题：不超过20个字，带有吸引力和emoji
- 正文：300-800字，用闺蜜聊天的口吻，分段清晰，适当使用emoji
- 标签：3-5个相关话题标签

素材场景：{scene}
素材标题：{content_title}

请以 JSON 格式返回：{"title": "...", "content": "...", "tags": ["...", "..."]}
```

---

### 4.2 `POST /api/ai/generate-video` — AI 视频生成（Veo 3.1）

**用途**：将图片 + 文字描述通过 Veo 3.1 模型生成高质量视频，用于内容生产工作台。

**请求体**：

```json
{
  "prompt": "一位年轻女性展示粉底液上妆过程，柔光美妆风格，温馨自然",
  "image": "https://xxx.com/cover.jpg",
  "last_image": "",
  "reference_images": [],
  "aspect_ratio": "9:16",
  "duration_seconds": 8,
  "generate_audio": true,
  "resolution": "1080p",
  "negative_prompt": "",
  "person_generation": "allow_adult"
}
```

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `prompt` | string | 是 | 视频描述文本 |
| `image` | string | 否 | 首帧图片（URL 或 base64） |
| `last_image` | string | 否 | 尾帧图片（URL 或 base64） |
| `reference_images` | object[] | 否 | 参考图片列表，每项含 `image` 和 `reference_type`（`asset`/`style`）。上游限制：最多 3 张 `asset` 或最多 1 张 `style`，且不可混用；**当前工作台前端保留参考图 UI，但暂不上送该字段到上游。** |
| `aspect_ratio` | string | 否 | 宽高比：`16:9`（横版）或 `9:16`（竖版，适合小红书）。默认 `16:9` |
| `duration_seconds` | int | 否 | 视频时长：`4` / `6` / `8` 秒。接口在使用 `reference_images` 时只能为 8；由于当前工作台暂不上送参考图，前端会按用户选择归一到 `4/6/8`。 |
| `generate_audio` | bool | 是 | 是否生成音频 |
| `resolution` | string | 否 | 分辨率：`720p`（默认）或 `1080p` |
| `negative_prompt` | string | 否 | 负面提示词（不希望出现的内容） |
| `person_generation` | string | 否 | 人物生成控制：`allow_adult`（默认）/ `dont_allow` / `allow_all` |
| `sample_count` | int | 否 | 生成数量 1-4，默认 1 |
| `seed` | uint32 | 否 | 随机种子，相同种子+参数产生相同输出 |

**前端工作台补充说明**：

- 视频任务成功后，工作台会自动切到 Step 6 结果页，并在页面内直接播放生成结果。
- 点击“保存到任务列表”后，当前生成结果会立即写入工作台底部的“历史生成任务”列表，并持久化到浏览器本地存储；刷新页面后仍可继续查看。
- 静态工作台中的“多平台发布中心”已从前端模拟发布切换为真实接口模式：会基于历史生成任务展示待发布列表、可用账号、发布动作和发布记录；在发布操作台中支持多选、全选、清空账号，也可直接选择“所有账号”，并按账号逐个调用 `/api/xhs/publish` 执行真实发布或加入定时队列。只有接口返回成功时才写入“已发布/待定时”，失败原因会直接写入发布记录，避免页面显示成功但小红书 App 无帖子。
- 静态工作台中的“账号矩阵管理”已恢复预览版内容：支持查看账号统计、Cookie 状态、健康评分、手动添加账号、模拟验证与解除托管，避免点击导航后只看到占位页。
- 结果区同时支持弹层全屏预览与新开页面查看；轮询期间的 DOM 更新已加空节点保护，避免用户切页或重渲染时出现前端报错。

**响应体**：

```json
{
  "success": true,
  "task_id": "task_abc123def456",
  "message": "视频生成任务已提交，预计耗时 60-120 秒"
}
```

**实现逻辑**：

后端作为代理，转发请求到 jiekou.ai：

```
POST https://api.jiekou.ai/v3/async/veo-3.1-generate-img2video
Authorization: Bearer {JIEKOU_AI_API_KEY}
Content-Type: application/json
```

返回 `task_id` 给前端，前端通过轮询 4.3 接口获取结果。

---

### 4.3 `GET /api/ai/video-task/:task_id` — 查询视频生成进度

**用途**：前端轮询（建议每 5 秒一次）查询视频生成任务的处理状态和最终结果。

**路径参数**：

| 参数 | 类型 | 说明 |
|------|------|------|
| `task_id` | string | 由 4.2 接口返回的任务 ID |

**响应体**（处理中）：

```json
{
  "success": true,
  "status": "TASK_STATUS_PROCESSING",
  "progress_percent": 65,
  "eta": 30,
  "videos": null
}
```

**响应体**（完成）：

```json
{
  "success": true,
  "status": "TASK_STATUS_SUCCEED",
  "progress_percent": 100,
  "eta": 0,
  "videos": [
    {
      "video_url": "https://storage.googleapis.com/...",
      "video_type": "mp4",
      "video_url_ttl": 3600
    }
  ]
}
```

**响应体**（失败）：

```json
{
  "success": false,
  "status": "TASK_STATUS_FAILED",
  "progress_percent": 0,
  "eta": 0,
  "reason": "Content policy violation",
  "videos": null
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| `status` | string | `TASK_STATUS_QUEUED` / `TASK_STATUS_PROCESSING` / `TASK_STATUS_SUCCEED` / `TASK_STATUS_FAILED` |
| `progress_percent` | number | 完成进度百分比 0-100 |
| `eta` | number | 预计剩余秒数 |
| `reason` | string | 失败原因（仅失败时） |
| `videos` | array | 视频结果列表（仅成功时） |
| `videos[].video_url` | string | 视频下载 URL |
| `videos[].video_type` | string | `mp4` / `gif` |
| `videos[].video_url_ttl` | number | URL 有效期（秒），默认 3600 |

**实现逻辑**：

```
GET https://api.jiekou.ai/v3/async/task-result?task_id={task_id}
Authorization: Bearer {JIEKOU_AI_API_KEY}
```

---

### 4.4 `POST /api/xhs/publish` — 发布笔记到小红书

**用途**：通过 Playwright 自动化操作小红书创作者平台，将图文/视频笔记发布到指定账号。

**请求体**：

```json
{
  "account_id": "acc_xhs_001",
  "title": "这个粉底液真的绝了！闺蜜们冲",
  "content": "姐妹们～今天给大家分享一个超级好用的宝贝...",
  "tags": ["美妆", "粉底液", "种草"],
  "media_urls": [
    "https://picsum.photos/400/500?random=1",
    "https://picsum.photos/400/500?random=2"
  ],
  "content_type": "image",
  "publish_mode": "now",
  "scheduled_time": ""
}
```

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `account_id` | string | 是 | 发布账号 ID |
| `title` | string | 是 | 笔记标题（≤20字） |
| `content` | string | 是 | 笔记正文（≤1000字） |
| `tags` | string[] | 否 | 话题标签列表（≤10个） |
| `media_urls` | string[] | 是 | 图片/视频 URL 列表 |
| `content_type` | string | 是 | `image`（图文）或 `video`（视频） |
| `publish_mode` | string | 是 | `now`（立即发布）或 `scheduled`（定时发布） |
| `scheduled_time` | string | 否 | 定时发布时间，格式 `YYYY-MM-DD HH:MM` |

**响应体**（成功）：

```json
{
  "success": true,
  "publish_status": "published",
  "xhs_note_url": "https://www.xiaohongshu.com/explore/xxx",
  "message": "笔记发布成功"
}
```

**响应体**（失败）：

```json
{
  "success": false,
  "publish_status": "failed",
  "error_message": "Cookie 已过期，请重新扫码登录"
}
```

**实现逻辑（Playwright 操作序列）**：

参考 `social-auto-upload` 项目的 `XiaoHongShuNote` / `XiaoHongShuVideo` 类：

1. 加载账号 Cookie JSON（Playwright `storage_state` 格式）
2. 注入 `stealth.min.js` 反检测脚本
3. 根据 `content_type` 导航到对应发布页：
   - 图文：`https://creator.xiaohongshu.com/publish/publish?target=image`
   - 视频：`https://creator.xiaohongshu.com/publish/publish?target=video`
4. 上传媒体文件（`input[type=file]` → `SetInputFiles`）
5. 等待上传完成（图文：标题输入框出现；视频：出现"上传成功"文字）
6. 填写标题：`input[placeholder*="填写标题"]` → `.Fill(title[:20])`
7. 填写正文：`p[data-placeholder*="输入正文描述"]` → 键盘模拟输入
8. 添加标签：键盘输入 `#标签名` → 等待话题面板 → 点击第一个建议
9. 定时发布（可选）：点击"定时发布"开关 → 填写时间
10. 点击"发布"按钮
11. 等待跳转到 `creator.xiaohongshu.com/publish/success`
12. 更新 Cookie（`context.StorageState()` 保存最新状态）

---

### 4.5 `POST /api/xhs/login/start` — 获取扫码二维码

**用途**：启动小红书扫码登录流程，返回二维码图片。

**请求体**：

```json
{
  "platform": "xiaohongshu"
}
```

**响应体**：

```json
{
  "success": true,
  "qr_image": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg...",
  "session_id": "sess_1713520800_abc123"
}
```

**实现逻辑**：

1. 启动 Playwright Chromium（headless 模式）
2. 创建新的浏览器上下文，注入 `stealth.min.js`
3. 导航到 `https://creator.xiaohongshu.com/login`
4. 等待登录框出现，切换到"扫一扫"面板
5. 提取二维码 `<img>` 元素的 `src` 属性（`data:image/png;base64,...`）
6. 生成 `session_id`，将浏览器 context + page 缓存到内存 Map
7. 返回 `qr_image` 和 `session_id`

**关键选择器**（参考 social-auto-upload）：

```python
XHS_LOGIN_BOX_SELECTOR = "div[class*='login-box']"
XHS_LOGIN_SWITCH_SELECTOR = "img.css-wemwzq"  # 切换到扫一扫
# 二维码图片定位：
'.login-box-container' > getByText("APP扫一扫登录") > following-sibling img
```

---

### 4.6 `POST /api/xhs/login/refresh` — 刷新二维码

**用途**：二维码过期后刷新，复用已有浏览器会话。

**响应体**：

```json
{
  "success": true,
  "qr_image": "data:image/png;base64,..."
}
```

**实现逻辑**：

1. 从缓存获取当前登录会话的 page
2. 刷新页面或重新提取二维码
3. 返回新的 `qr_image`
4. 如果会话已过期，回退到重新执行 `login/start` 流程

---

### 4.7 `POST /api/xhs/login/confirm` — 确认扫码登录

**用途**：用户在手机端扫码后，前端调用此接口确认登录状态。

**请求体**：

```json
{
  "platform": "xiaohongshu"
}
```

**响应体**（成功）：

```json
{
  "success": true,
  "status": "logged_in",
  "message": "登录成功",
  "account": {
    "id": "acc_xhs_1713520800",
    "nickname": "Kevin",
    "xhs_id": "6381258701",
    "avatar_url": "https://sns-avatar-qc.xhscdn.com/...",
    "fans_count": 0,
    "notes_count": 0,
    "likes_collected": 0
  }
}
```

**响应体**（未检测到登录）：

```json
{
  "success": false,
  "status": "not_logged_in",
  "message": "未检测到登录，请先扫码再点确认"
}
```

**实现逻辑**：

1. 从缓存获取登录会话的 page
2. 判断登录是否完成：
   - URL 不再是 `creator.xiaohongshu.com/login`
   - 登录框不再可见
3. 成功则：
   - 调用 `context.StorageState()` 保存 Cookie 到 JSON 文件
   - 从 localStorage 的 `USER_INFO_FOR_BIZ` 提取用户信息（userId, userName, userAvatar, redId）
   - 二次验证 Cookie 有效性（访问发布页看是否被重定向）
4. 清理浏览器会话
5. 返回账号信息

**Cookie 文件格式**（Playwright storage_state 标准格式）：

```json
{
  "cookies": [
    {
      "name": "a1",
      "value": "19d82f38efw...",
      "domain": ".xiaohongshu.com",
      "path": "/",
      "expires": 1807554493,
      "httpOnly": false,
      "secure": false,
      "sameSite": "Lax"
    },
    {
      "name": "customer-sso-sid",
      "value": "68c517627941426...",
      "domain": ".xiaohongshu.com"
    },
    {
      "name": "access-token-creator.xiaohongshu.com",
      "value": "customer.creator.AT-..."
    }
  ],
  "origins": [
    {
      "origin": "https://creator.xiaohongshu.com",
      "localStorage": [
        {
          "name": "USER_INFO_FOR_BIZ",
          "value": "{\"userId\":\"...\",\"userName\":\"Kevin\",...}"
        }
      ]
    }
  ]
}
```

---

### 4.8 `POST /api/xhs/login/cancel` — 取消登录

**用途**：用户关闭扫码弹窗时调用，清理后端资源。

**响应体**：

```json
{
  "success": true
}
```

**实现逻辑**：关闭并清理缓存的浏览器 context 和 page。

---

### 4.9 `POST /api/xhs/accounts/:id/verify` — 验证 Cookie 有效性

**用途**：检查指定账号的 Cookie 是否仍然有效。

**路径参数**：

| 参数 | 类型 | 说明 |
|------|------|------|
| `id` | string | 账号 ID |

**响应体**：

```json
{
  "status": "valid"
}
```

或

```json
{
  "status": "expired"
}
```

**实现逻辑**（参考 social-auto-upload 的 `cookie_auth` 函数）：

1. 加载账号的 Cookie JSON 文件
2. 启动 Playwright 浏览器，加载 `storage_state`
3. 注入 `stealth.min.js`
4. 访问 `https://creator.xiaohongshu.com/publish/publish?target=video`
5. 等待 3 秒后检查：
   - URL 被重定向到登录页 → `expired`
   - 页面出现登录框 → `expired`
   - 正常停留在发布页 → `valid`
6. 关闭浏览器

---

## 五、Go 项目结构

```
openclaw-backend/
├── cmd/
│   └── server/
│       └── main.go                    # Gin 启动入口、路由注册、CORS 配置
│
├── internal/
│   ├── handler/                       # HTTP Handler 层（接收请求、返回响应）
│   │   ├── xhs_login.go              # POST /api/xhs/login/start|refresh|confirm|cancel
│   │   ├── xhs_account.go            # POST /api/xhs/accounts/:id/verify
│   │   ├── xhs_publish.go            # POST /api/xhs/publish
│   │   ├── ai_content.go             # POST /api/ai/generate-content
│   │   └── ai_video.go               # POST /api/ai/generate-video + GET /api/ai/video-task/:id
│   │
│   ├── service/                       # 业务逻辑层
│   │   ├── browser.go                # Playwright 浏览器生命周期管理（全局单例）
│   │   ├── xhs_login.go              # 扫码登录完整流程
│   │   ├── xhs_publish.go            # 自动发布笔记流程
│   │   ├── ai_content.go             # LLM 文案生成（调用 OpenAI/通义千问）
│   │   └── ai_video.go               # Veo 3.1 视频生成（转发 jiekou.ai）
│   │
│   ├── model/                         # 数据模型（与前端 TypeScript 对应）
│   │   ├── account.go                # XhsAccount 结构体
│   │   ├── content.go                # ContentItem 结构体
│   │   └── publish_log.go            # PublishLog 结构体
│   │
│   └── store/                         # 存储层
│       └── cookie_store.go           # Cookie JSON 文件的读写管理
│
├── configs/
│   └── config.yaml                    # 应用配置文件
│
├── data/
│   └── cookies/                       # Cookie JSON 文件存储目录（运行时生成）
│
├── utils/
│   └── stealth.min.js                 # Playwright 反检测脚本（从 social-auto-upload 复制）
│
├── go.mod
├── go.sum
└── README.md
```

---

## 六、配置文件

### `configs/config.yaml`

```yaml
server:
  port: 3001
  cors_origins:
    - "http://localhost:5173"
    - "http://localhost:5174"

# Veo 3.1 视频生成（jiekou.ai）
jiekou_ai:
  api_key: "your-jiekou-ai-api-key"
  base_url: "https://api.jiekou.ai"
  # 视频生成端点
  video_endpoint: "/v3/async/veo-3.1-generate-img2video"
  # 任务结果查询端点
  task_result_endpoint: "/v3/async/task-result"

# LLM 文案生成
llm:
  provider: "openai"                  # openai / qwen / deepseek
  api_key: "your-llm-api-key"
  model: "gpt-4o-mini"
  base_url: "https://api.openai.com/v1"

# Playwright 浏览器配置
browser:
  headless: true
  chrome_path: ""                     # 留空则使用 Playwright 内置 Chromium
  stealth_js: "./utils/stealth.min.js"
  login_session_timeout: 300          # 登录会话超时（秒），默认 5 分钟

# 存储配置
storage:
  cookie_dir: "./data/cookies"        # Cookie JSON 文件目录
```

---

## 七、核心技术实现要点

### 7.1 Veo 3.1 视频生成流程

```
前端 (Studio iframe / Publish 页面)
  │
  │  ① POST /api/ai/generate-video
  │     body: { prompt, image, aspect_ratio: "9:16", ... }
  ▼
Go 后端
  │  → 转发到 https://api.jiekou.ai/v3/async/veo-3.1-generate-img2video
  │  ← 收到 { "task_id": "xxx" }
  │
  │  ② 返回 task_id 给前端
  ▼
前端开始轮询（每 5 秒）
  │
  │  ③ GET /api/ai/video-task/xxx
  ▼
Go 后端
  │  → 转发到 https://api.jiekou.ai/v3/async/task-result?task_id=xxx
  │  ← 收到 { task.status, progress_percent, videos[] }
  │
  │  ④ 返回状态给前端
  │     - QUEUED/PROCESSING → 继续轮询
  │     - SUCCEED → 返回 video_url，前端停止轮询
  │     - FAILED → 返回错误原因，前端停止轮询
  ▼
前端展示/使用生成的视频
```

### 7.2 Playwright 浏览器生命周期管理

```go
// service/browser.go
var (
    pwInstance    *playwright.Playwright
    pwOnce       sync.Once
    loginSessions sync.Map  // session_id -> *LoginSession
)

type LoginSession struct {
    SessionID   string
    Browser     playwright.Browser
    Context     playwright.BrowserContext
    Page        playwright.Page
    QRImage     string                    // 二维码 base64
    Platform    string
    CreatedAt   time.Time
}

// 初始化全局 Playwright 实例（应用启动时调用一次）
func InitPlaywright() error { ... }

// 创建登录会话（login/start 调用）
func CreateLoginSession(platform string) (*LoginSession, error) { ... }

// 获取登录会话（login/confirm|refresh|cancel 调用）
func GetLoginSession(sessionID string) (*LoginSession, bool) { ... }

// 清理登录会话
func CleanupLoginSession(sessionID string) { ... }

// 后台 goroutine：定时清理超时会话（每 30 秒扫描一次）
func StartSessionCleaner(timeout time.Duration) { ... }
```

**关键设计**：
- `login/start` 创建 session → 缓存到 `sync.Map`
- `login/confirm` 从 session 获取 page → 检查登录状态
- `login/cancel` 清理 session → 关闭浏览器
- **超时清理**：后台 goroutine 每 30 秒扫描，5 分钟未完成的 session 自动清理（关闭浏览器释放资源）

### 7.3 小红书发布 Playwright 操作序列

```go
// service/xhs_publish.go

func (s *XHSPublishService) PublishNote(ctx context.Context, req PublishRequest) (*PublishResult, error) {
    // 1. 加载 Cookie
    cookiePath := filepath.Join(s.cookieDir, req.AccountID+".json")
    context, err := s.browser.NewContext(playwright.BrowserNewContextOptions{
        StorageStatePath: &cookiePath,
    })

    // 2. 注入 stealth.js
    context.AddInitScript(playwright.Script{Path: &s.stealthJSPath})

    // 3. 打开新页面
    page, _ := context.NewPage()

    // 4. 导航到发布页
    if req.ContentType == "image" {
        page.Goto("https://creator.xiaohongshu.com/publish/publish?target=image")
    } else {
        page.Goto("https://creator.xiaohongshu.com/publish/publish?target=video")
    }

    // 5. 上传媒体文件
    // 需要先将 URL 下载为本地临时文件，再通过 SetInputFiles 上传
    uploadInput := page.Locator("input[type='file'][accept*='image']").First()
    uploadInput.SetInputFiles(localFilePaths)

    // 6. 等待上传完成
    page.Locator("input[placeholder*='填写标题']").WaitFor()

    // 7. 填写标题（≤20字）
    page.Locator("input[placeholder*='填写标题']").Fill(truncate(req.Title, 20))

    // 8. 填写正文
    desc := page.Locator("p[data-placeholder*='输入正文描述']")
    desc.Click()
    page.Keyboard().Type(req.Content)
    page.Keyboard().Press("Enter")

    // 9. 添加标签
    if len(req.Tags) > 0 {
        page.Keyboard().Type("#"+req.Tags[0], playwright.KeyboardTypeOptions{Delay: playwright.Float(30)})
        page.Locator("#creator-editor-topic-container .item").First().Click()
    }

    // 10. 定时发布（可选）
    if req.PublishMode == "scheduled" {
        page.Locator(".custom-switch-card").Filter(playwright.Has("定时发布")).Locator(".d-switch").Click()
        page.Locator(".d-datepicker-input-filter input.d-text").Fill(req.ScheduledTime)
    }

    // 11. 点击发布
    if req.PublishMode == "scheduled" {
        page.Locator("button:has-text('定时发布')").Click()
    } else {
        page.Locator("button:has-text('发布')").Click()
    }

    // 12. 等待发布成功
    page.WaitForURL("**/publish/success?**", playwright.PageWaitForURLOptions{
        Timeout: playwright.Float(30000),
    })

    // 13. 更新 Cookie
    context.StorageState(cookiePath)

    return &PublishResult{Success: true, XhsNoteURL: page.URL()}, nil
}
```

### 7.4 反检测机制

`stealth.min.js`（176KB）从 `social-auto-upload` 项目复制，通过 `context.AddInitScript()` 在每个页面加载前注入，用于：
- 隐藏 `navigator.webdriver` 标识
- 伪造 `navigator.plugins` 和 `navigator.languages`
- 覆盖 `WebGL` 指纹
- 模拟正常用户的 Chrome 行为特征

### 7.5 Cookie 文件管理

| 操作 | 触发时机 | 说明 |
|------|---------|------|
| 创建 | `login/confirm` 成功时 | `context.StorageState(path)` 保存 |
| 读取 | `publish` / `verify` 时 | `browser.NewContext({ StorageStatePath })` 加载 |
| 更新 | 每次 Playwright 操作完成后 | 重新保存最新 Cookie（小红书会刷新 token） |
| 文件名 | `{account_id}.json` | 存储在 `data/cookies/` 目录 |

---

## 八、Go 依赖清单

```go
// go.mod
module openclaw-backend

go 1.22

require (
    github.com/gin-gonic/gin                             // Web 框架
    github.com/gin-contrib/cors                           // CORS 中间件
    github.com/playwright-community/playwright-go         // 浏览器自动化
    go.uber.org/zap                                       // 结构化日志
    gopkg.in/yaml.v3                                      // YAML 配置解析
    github.com/google/uuid                                // UUID 生成（session_id、account_id）
)
```

---

## 九、三大模块与 API 映射关系

```
┌────────────────────────────────────────────────────────────────┐
│                      前端模块 → 后端 API                        │
├────────────────────────────────────────────────────────────────┤
│                                                                │
│  内容生产工作台 (Studio iframe)                                  │
│  ├── AI 视频生成  → POST /api/ai/generate-video                │
│  │                  (Veo 3.1 via jiekou.ai)                    │
│  └── 查询视频进度 → GET  /api/ai/video-task/:task_id           │
│                                                                │
│  多平台发布中心 (Publish)                                       │
│  ├── AI 文案生成  → POST /api/ai/generate-content              │
│  │                  (LLM API: OpenAI / 通义千问)                │
│  └── 发布到小红书 → POST /api/xhs/publish                      │
│                     (Playwright 自动化操作)                      │
│                                                                │
│  账号矩阵管理 (Accounts)                                        │
│  ├── 扫码登录    → POST /api/xhs/login/start                   │
│  │               → POST /api/xhs/login/refresh                 │
│  │               → POST /api/xhs/login/confirm                 │
│  │               → POST /api/xhs/login/cancel                  │
│  └── Cookie 验证 → POST /api/xhs/accounts/:id/verify           │
│                     (Playwright Cookie 检测)                    │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

---

## 十、路由注册（main.go 核心代码）

```go
func main() {
    r := gin.Default()

    // CORS
    r.Use(cors.New(cors.Config{
        AllowOrigins:     []string{"http://localhost:5173", "http://localhost:5174"},
        AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
        AllowHeaders:     []string{"Content-Type", "Authorization"},
        AllowCredentials: true,
    }))

    // AI 内容生成
    ai := r.Group("/api/ai")
    {
        ai.POST("/generate-content", handler.GenerateContent)      // AI 文案
        ai.POST("/generate-video", handler.GenerateVideo)          // Veo 3.1 视频
        ai.GET("/video-task/:task_id", handler.GetVideoTask)       // 查询视频进度
    }

    // 小红书相关
    xhs := r.Group("/api/xhs")
    {
        // 登录
        xhs.POST("/login/start", handler.LoginStart)
        xhs.POST("/login/refresh", handler.LoginRefresh)
        xhs.POST("/login/confirm", handler.LoginConfirm)
        xhs.POST("/login/cancel", handler.LoginCancel)

        // 账号
        xhs.POST("/accounts/:id/verify", handler.VerifyAccount)

        // 发布
        xhs.POST("/publish", handler.Publish)
    }

    r.Run(":3001")
}
```

---

## 十一、参考资料

| 资源 | 地址 | 用途 |
|------|------|------|
| social-auto-upload | https://github.com/dreammis/social-auto-upload | 小红书登录/发布的 Playwright 实现参考 |
| 小红书核心实现 | `uploader/xiaohongshu_uploader/main.py`（688行） | 登录、发布、Cookie 验证的完整 Python 实现 |
| Veo 3.1 API 文档 | https://docs.jiekou.ai/docs/models/reference-veo-3.1-generate-img2video | 视频生成接口文档 |
| 任务结果查询 API | https://docs.jiekou.ai/docs/models/reference-get-async-task-result | 异步任务结果查询 |
| playwright-go | https://github.com/playwright-community/playwright-go | Go 版 Playwright |
| Gin 框架 | https://github.com/gin-gonic/gin | Go Web 框架 |

---

## 十二、开发优先级建议

| 阶段 | 任务 | 说明 |
|------|------|------|
| **P0** | 账号登录 5 个 API | 前端已对接，最先需要后端实现 |
| **P0** | AI 文案生成 | Publish 页面等待对接 |
| **P1** | 小红书发布 | 替代前端 setTimeout 模拟 |
| **P1** | AI 视频生成 | Studio 模块增强 |
| **P2** | 多平台扩展 | 抖音、快手等平台 API 预留 |
