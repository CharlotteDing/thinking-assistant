# 🧠 显化思考助手

> 把碎片变成思考，把思考变成认知

一款帮助你外化思考过程的智能助手。扔给它一段话、一个想法、一个结论，它会帮你记录、分析、追问、关联——让你的隐含思维显形。

## ✨ 核心功能

### 三大对话能力

| 能力 | 说明 | 触发条件 |
|------|------|----------|
| **碎片收集** | 静默记录你的想法片段，提取关键词和主题 | 普通陈述、随笔 |
| **结论追问** | 识别成型结论，追问隐含前提，帮你显化思考过程 | 包含"我决定""我觉得应该"等结论性表述 |
| **关联唤醒** | 发现与历史碎片的语义关联，提醒你回顾 | 与已有碎片存在关键词/主题重叠 |

### 四大功能模块

- **💬 对话** — 自由输入，助手自动判断碎片/结论/关联并给出不同类型的回复
- **📚 知识库** — 按主题聚合碎片，支持 AI 自动归类，构建个人知识体系
- **🔖 碎片** — 浏览所有碎片及 AI 分析结果（关键词、摘要、情感、隐含前提等）
- **🔍 搜索** — 全文检索碎片内容和关键词

### 双模式架构

| 模式 | 处理方式 | 特点 |
|------|----------|------|
| **📋 免费版** | 规则引擎（关键词/主题/情感词典） | 零成本、即时响应、无需 API |
| **🤖 AI Pro** | LLM 深度分析 | 精准提取、个性化追问、隐含前提挖掘 |

## 🏗️ 技术架构

```
┌──────────────────────────────────────────────┐
│                   前端 (Next.js + React)       │
│  对话页 │ 知识库页 │ 碎片页 │ 搜索页           │
└──────────────┬───────────────────────────────┘
               │ API
┌──────────────▼───────────────────────────────┐
│                  后端 (Next.js API Routes)     │
│                                               │
│  /api/chat          → 对话处理                │
│  /api/fragments     → 碎片 CRUD               │
│  /api/knowledge     → 知识主题查询             │
│  /api/search        → 全文检索                │
│  /api/feishu/webhook→ 飞书消息回调            │
│  /api/demo/seed     → 演示数据加载            │
│                                               │
│  ┌─────────────┐  ┌──────────────────────┐   │
│  │  规则引擎    │  │  AI 处理器 (z-ai-sdk) │   │
│  │  (免费版)    │  │  (Pro版)             │   │
│  └─────────────┘  └──────────────────────┘   │
└──────────────┬───────────────────────────────┘
               │
┌──────────────▼───────────────────────────────┐
│           数据库 (Prisma + SQLite)             │
│                                               │
│  Layer 1: Fragment (原始碎片)                  │
│  Layer 2: ProcessedFragment (AI处理层)         │
│  Layer 3: KnowledgeTopic (知识主题层)          │
│  + Tag / ThoughtChain / Conversation          │
└──────────────────────────────────────────────┘
```

### 三层数据仓库设计

| 层级 | 模型 | 说明 |
|------|------|------|
| **原始层** | Fragment | 用户原始输入，不做任何修改 |
| **处理层** | ProcessedFragment | AI/规则引擎提取的结构化信息（关键词、主题、情感、摘要、隐含前提、追问问题） |
| **应用层** | KnowledgeTopic | 主题聚合，支持粗粒度→细粒度层级，为未来 AI Agent 提供选材基础 |

## 🚀 快速开始

### 环境要求

- Node.js 18+
- Bun (推荐) 或 npm

### 安装

```bash
# 克隆仓库
git clone https://github.com/CharlotteDing/thinking-assistant.git
cd thinking-assistant

# 安装依赖
bun install

# 初始化数据库
bunx prisma db push
bunx prisma generate
```

### 配置

创建 `.env` 文件：

```env
# 数据库
DATABASE_URL="file:./dev.db"

# 处理模式（rule=免费规则引擎，ai=Pro模式）
PROCESSING_MODE=rule

# 飞书机器人（可选）
FEISHU_VERIFICATION_TOKEN=your_verification_token
FEISHU_ENCRYPT_KEY=your_encrypt_key
```

### 启动

```bash
bun run dev
```

访问 http://localhost:3000 即可使用。

首次进入会看到登录页面，输入昵称即可开始。点击「加载演示对话」可快速体验完整功能。

## 📱 飞书集成

1. 在[飞书开放平台](https://open.feishu.cn/)创建机器人应用
2. 配置事件订阅，将 Webhook URL 设置为：`https://你的域名/api/feishu/webhook`
3. 订阅 `im.message.receive_v1` 事件
4. 在 `.env` 中填入 `FEISHU_VERIFICATION_TOKEN`

> **注意**：飞书要求 3 秒内返回 200，生产环境建议异步处理（先返回 200，再调用飞书 API 主动发送回复）。

## 🛠️ 技术栈

| 类别 | 技术 |
|------|------|
| 框架 | Next.js 16 (App Router) |
| 前端 | React 19 + Tailwind CSS 4 + shadcn/ui |
| 数据库 | Prisma ORM + SQLite (MVP) |
| AI | z-ai-web-dev-sdk (Pro模式) |
| 语言 | TypeScript |
| 部署 | Vercel (推荐) |

## 📂 项目结构

```
├── prisma/
│   └── schema.prisma          # 数据库模型定义
├── src/
│   ├── app/
│   │   ├── page.tsx           # 主页面（4个Tab + 登录页）
│   │   ├── layout.tsx         # 布局
│   │   ├── globals.css        # 全局样式
│   │   └── api/
│   │       ├── chat/route.ts           # 对话接口
│   │       ├── fragments/route.ts      # 碎片CRUD
│   │       ├── fragments/[id]/route.ts # 单条碎片操作
│   │       ├── knowledge/route.ts      # 知识库查询
│   │       ├── knowledge/auto-organize/route.ts  # AI自动归类
│   │       ├── search/route.ts         # 全文搜索
│   │       ├── feishu/webhook/route.ts # 飞书回调
│   │       ├── demo/seed/route.ts      # 演示数据
│   │       ├── conversations/route.ts  # 对话管理
│   │       └── conversations/[id]/route.ts
│   ├── components/
│   │   └── ui/                # shadcn/ui 组件
│   ├── hooks/                 # React hooks
│   └── lib/
│       ├── db.ts              # Prisma 客户端
│       ├── ai-processor.ts    # AI 处理器（Pro模式）
│       ├── rule-engine.ts     # 规则引擎（免费模式）
│       └── utils.ts           # 工具函数
├── public/                    # 静态资源
├── package.json
└── README.md
```

## 🗺️ 路线图

- [x] Web 端 MVP（对话 + 碎片 + 知识库 + 搜索）
- [x] 规则引擎免费版
- [x] AI Pro 模式
- [x] 演示数据加载
- [x] 飞书 Webhook 集成
- [ ] 微信渠道接入
- [ ] 用户认证系统（NextAuth）
- [ ] 语义向量匹配（pgvector / embedding）
- [ ] 思考链可视化（碎片→追问→结论完整路径）
- [ ] 移动端适配
- [ ] 数据导出（Markdown / JSON）
- [ ] 多人协作（分享知识主题）

## 📄 License

MIT

---

**Made with 🧠 by [CharlotteDing](https://github.com/CharlotteDing)**
