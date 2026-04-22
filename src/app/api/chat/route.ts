import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { analyzeFragment, findAssociations, generateAssistantResponse } from '@/lib/ai-processor';

// POST /api/chat - 对话接口
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, conversationId } = body;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: '消息不能为空' },
        { status: 400 }
      );
    }

    // 1. 获取或创建对话
    let conversation;
    if (conversationId) {
      conversation = await db.conversation.findUnique({
        where: { id: conversationId },
        include: { messages: { orderBy: { createdAt: 'asc' } } }
      });
    }

    if (!conversation) {
      conversation = await db.conversation.create({
        data: { title: message.trim().slice(0, 30) },
        include: { messages: true }
      });
    }

    // 2. 保存用户消息
    const userMessage = await db.message.create({
      data: {
        conversationId: conversation.id,
        role: 'user',
        content: message.trim(),
        messageType: 'chat'
      }
    });

    // 3. 处理碎片（核心逻辑）
    const fragment = await db.fragment.create({
      data: {
        content: message.trim(),
        source: 'web'
      }
    });

    const analysis = await analyzeFragment(message.trim());

    const processed = await db.processedFragment.create({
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

    // 4. 关联匹配
    const associations = await findAssociations(fragment.id, analysis.keywords, analysis.topics);

    // 5. 生成助手回复
    const assistantContent = await generateAssistantResponse(message.trim(), analysis, associations);

    // 确定消息类型
    let messageType = 'fragment_capture';
    if (analysis.isConclusion) {
      messageType = 'conclusion_probe';
    }
    if (associations.length > 0 && !analysis.isConclusion) {
      messageType = 'association_hint';
    }

    // 6. 保存助手消息
    const assistantMessage = await db.message.create({
      data: {
        conversationId: conversation.id,
        role: 'assistant',
        content: assistantContent,
        messageType,
        relatedFragmentId: fragment.id
      }
    });

    return NextResponse.json({
      success: true,
      data: {
        conversationId: conversation.id,
        userMessage,
        assistantMessage,
        analysis,
        associations,
        processed
      }
    });
  } catch (error: any) {
    console.error('Chat error:', error);
    return NextResponse.json(
      { success: false, error: error.message || '对话处理失败' },
      { status: 500 }
    );
  }
}
