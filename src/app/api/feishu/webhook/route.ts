import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { analyzeFragment, findAssociations, generateAssistantResponse } from '@/lib/ai-processor';

// 飞书事件回调验证密钥（需要替换为你的验证密钥）
const FEISHU_VERIFICATION_TOKEN = process.env.FEISHU_VERIFICATION_TOKEN || 'your_verification_token';
const FEISHU_ENCRYPT_KEY = process.env.FEISHU_ENCRYPT_KEY || '';

// POST /api/feishu/webhook - 飞书机器人事件回调
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // 1. 处理URL验证（首次配置事件订阅时飞书会发送验证请求）
    if (body.type === 'url_verification') {
      return NextResponse.json({
        challenge: body.challenge
      });
    }

    // 2. 处理事件回调
    if (body.header && body.header.event_type) {
      const eventType = body.header.event_type;

      // 验证token
      if (body.header.token !== FEISHU_VERIFICATION_TOKEN && FEISHU_VERIFICATION_TOKEN !== 'your_verification_token') {
        return NextResponse.json(
          { success: false, error: '验证失败' },
          { status: 403 }
        );
      }

      // 处理消息事件
      if (eventType === 'im.message.receive_v1') {
        const messageData = body.event.message;
        const messageContent = messageData.content;

        // 解析消息内容
        let text = '';
        try {
          const contentObj = JSON.parse(messageContent);
          text = contentObj.text || '';
        } catch {
          text = messageContent;
        }

        if (!text.trim()) {
          return NextResponse.json({ success: true });
        }

        // 处理碎片（和chat接口相同的逻辑）
        const fragment = await db.fragment.create({
          data: {
            content: text.trim(),
            source: 'feishu',
            sourceId: messageData.message_id
          }
        });

        const analysis = await analyzeFragment(text.trim());

        await db.processedFragment.create({
          data: {
            fragmentId: fragment.id,
            keywords: analysis.keywords.join(','),
            topics: analysis.topics.join(','),
            sentiment: analysis.sentiment,
            summary: analysis.summary,
            isConclusion: analysis.isConclusion,
            conclusionType: analysis.conclusionType,
            hiddenPremise: analysis.hiddenPremise,
            followUpQuestions: analysis.followUpQuestions ? JSON.stringify(analysis.followUpQuestions) : null
          }
        });

        // 创建标签
        const allTags = [...analysis.keywords, ...analysis.topics];
        for (const tagName of allTags) {
          const tag = await db.tag.upsert({
            where: { name: tagName },
            create: { name: tagName, category: analysis.topics.includes(tagName) ? 'topic' : 'default' },
            update: {}
          });
          await db.fragmentTag.upsert({
            where: {
              fragmentId_tagId: { fragmentId: fragment.id, tagId: tag.id }
            },
            create: { fragmentId: fragment.id, tagId: tag.id },
            update: {}
          });
        }

        // 关联匹配
        const associations = await findAssociations(fragment.id, analysis.keywords, analysis.topics);

        // 生成回复
        const replyContent = await generateAssistantResponse(text.trim(), analysis, associations);

        // 注意：飞书机器人回复需要调用飞书API
        // 这里返回回复内容，实际部署时需要调用飞书消息发送API
        // 飞书要求3秒内返回200，AI处理可能较慢
        // 生产环境建议使用异步处理：先返回200，再用飞书API主动发送回复

        return NextResponse.json({
          success: true,
          reply: replyContent,
          note: '生产环境需要调用飞书API发送消息，请参考配置指南'
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Feishu webhook error:', error);
    return NextResponse.json(
      { success: false, error: error.message || '飞书回调处理失败' },
      { status: 500 }
    );
  }
}
