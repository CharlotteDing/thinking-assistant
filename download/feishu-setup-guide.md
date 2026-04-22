# 飞书机器人配置指南

## 显化思考助手 - 飞书接入配置

### 前置条件
- 你已有一个飞书应用（你说已经有了）
- 你的 Web 产品已部署上线，有一个公网可访问的域名

---

### 第一步：开启机器人能力

1. 进入 [飞书开放平台](https://open.feishu.cn/) → 你的应用
2. 左侧菜单 → **应用能力** → **机器人**
3. 点击 **开启机器人能力**
4. 填写机器人名称和描述，比如：
   - 名称：`显化思考助手`
   - 描述：`帮我收集碎片、追问结论、唤醒关联思考`

### 第二步：配置事件订阅

1. 左侧菜单 → **事件与回调** → **事件配置**
2. **请求地址配置**：
   - 填写你的 Webhook URL：`https://你的域名/api/feishu/webhook`
   - 飞书会发送一个验证请求（type=url_verification），代码已处理
3. **验证令牌（Verification Token）**：
   - 复制页面上的 Verification Token
   - 在你的部署环境中设置环境变量：
     ```
     FEISHU_VERIFICATION_TOKEN=你的验证令牌
     ```
4. **Encrypt Key**（可选）：
   - 如果开启了加密，设置环境变量：
     ```
     FEISHU_ENCRYPT_KEY=你的加密密钥
     ```

### 第三步：添加事件

在事件配置页面，添加以下事件：

| 事件名称 | Event Key | 用途 |
|---------|-----------|------|
| 接收消息 | `im.message.receive_v1` | 接收用户发给机器人的消息 |

1. 点击 **添加事件**
2. 搜索 `im.message.receive_v1`
3. 选中并添加

### 第四步：配置权限

左侧菜单 → **权限管理**，确保以下权限已开通：

| 权限名称 | 权限标识 | 用途 |
|---------|---------|------|
| 获取与发送单聊、群组消息 | `im:message` | 接收和发送消息 |
| 读取用户信息 | `contact:user.base:readonly` | 获取用户基本信息（可选） |

### 第五步：发布版本

1. 左侧菜单 → **版本管理与发布**
2. 点击 **创建版本**
3. 填写版本号和更新说明
4. 提交审核（企业自建应用通常秒过）

### 第六步：测试

1. 在飞书中搜索你的机器人名称
2. 发送一条测试消息，比如：`今天在想要不要换个方向`
3. 机器人应该会回复处理结果

---

## 飞书消息回复方式（重要）

目前代码中的飞书 Webhook 端点会处理消息并返回回复内容，但飞书机器人需要 **主动调用消息发送 API** 才能真正回复用户。

### 你需要做的：添加飞书消息发送逻辑

在 `/api/feishu/webhook/route.ts` 中，处理完消息后，需要调用飞书 API 发送回复：

```typescript
// 发送飞书消息
async function sendFeishuMessage(appId: string, appSecret: string, receiveId: string, content: string) {
  // 1. 获取 tenant_access_token
  const tokenRes = await fetch('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      app_id: appId,
      app_secret: appSecret
    })
  });
  const tokenData = await tokenRes.json();
  const token = tokenData.tenant_access_token;

  // 2. 发送消息
  await fetch('https://open.feishu.cn/open-apis/im/v1/messages', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      receive_id: receiveId,
      msg_type: 'text',
      content: JSON.stringify({ text: content })
    })
  });
}
```

### 环境变量配置

在你的部署环境中添加以下环境变量：

```env
FEISHU_APP_ID=你的应用ID
FEISHU_APP_SECRET=你的应用Secret
FEISHU_VERIFICATION_TOKEN=你的验证令牌
FEISHU_ENCRYPT_KEY=你的加密密钥（如果有）
```

---

## 关于异步处理

飞书要求 Webhook 在 **3秒内返回 200**，否则会重试。但 AI 处理可能需要更长时间。

### 推荐方案：异步处理

1. Webhook 收到消息后，立即返回 200
2. 在后台异步处理消息（AI分析、关联匹配等）
3. 处理完成后，调用飞书 API 主动发送回复

代码中已预留了这个设计，你可以根据部署环境选择：
- **简单方案**：直接在 Webhook 中处理（AI 响应 < 3秒时可用）
- **可靠方案**：使用消息队列（如 Bull/BullMQ）异步处理

---

## 架构图

```
用户在飞书发消息
      │
      ▼
飞书服务器 → POST /api/feishu/webhook
      │
      ├── 立即返回 200
      │
      └── 异步处理：
           ├── 保存原始碎片（Layer 1）
           ├── AI分析（Layer 2）
           ├── 关联匹配
           └── 调用飞书API发送回复
```
