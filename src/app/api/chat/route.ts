import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { analyzeFragment, findAssociations, generateAssistantResponse } from '@/lib/ai-processor';
import { analyzeFragmentByRules, generateRuleBasedResponse } from '@/lib/rule-engine';

// 处理模式：rule（免费/规则引擎）或 ai（Pro/AI深度分析）
const PROCESSING_MODE = process.env.PROCESSING_MODE || 'ai';

// POST /api/chat - 对话接口
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, conversationId, mode } = body;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: '消息不能为空' },
        { status: 400 }
      );
    }

    // 决定处理模式：优先用请求参数，其次用环境变量
    const processingMode = mode || PROCESSING_MODE;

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

    // 3. 处理碎片
    const fragment = await db.fragment.create({
      data: {
        content: message.trim(),
        source: 'web'
      }
    });

    let analysisResult: any;
    let assistantContent: string;
    let processed;

    if (processingMode === 'rule') {
      // ===== 免费版：规则引擎处理 =====
      const ruleResult = analyzeFragmentByRules(message.trim());

      analysisResult = ruleResult;

      processed = await db.processedFragment.create({
        data: {
          fragmentId: fragment.id,
          keywords: ruleResult.keywords.join(','),
          topics: ruleResult.topics.join(','),
          sentiment: ruleResult.sentiment,
          summary: ruleResult.summary,
          isConclusion: ruleResult.isConclusion,
          conclusionType: ruleResult.conclusionType,
          hiddenPremise: ruleResult.hiddenPremise,
          followUpQuestions: ruleResult.followUpQuestions ? JSON.stringify(ruleResult.followUpQuestions) : null
        }
      });

      // 创建标签
      const allTags = [...ruleResult.keywords, ...ruleResult.topics];
      for (const tagName of allTags) {
        const tag = await db.tag.upsert({
          where: { name: tagName },
          create: { name: tagName, category: ruleResult.topics.includes(tagName) ? 'topic' : 'default' },
          update: {}
        });
        await db.fragmentTag.upsert({
          where: { fragmentId_tagId: { fragmentId: fragment.id, tagId: tag.id } },
          create: { fragmentId: fragment.id, tagId: tag.id },
          update: {}
        });
      }

      // 关联匹配
      const associations = await findAssociations(fragment.id, ruleResult.keywords, ruleResult.topics);

      // 生成规则引擎回复
      assistantContent = generateRuleBasedResponse(message.trim(), ruleResult, associations);

    } else {
      // ===== Pro版：AI深度分析 =====
      const aiResult = await analyzeFragment(message.trim());

      analysisResult = aiResult;

      processed = await db.processedFragment.create({
        data: {
          fragmentId: fragment.id,
          keywords: aiResult.keywords.join(','),
          topics: aiResult.topics.join(','),
          sentiment: aiResult.sentiment,
          summary: aiResult.summary,
          isConclusion: aiResult.isConclusion,
          conclusionType: aiResult.conclusionType,
          hiddenPremise: aiResult.hiddenPremise,
          followUpQuestions: aiResult.followUpQuestions ? JSON.stringify(aiResult.followUpQuestions) : null
        }
      });

      // 创建标签
      const allTags = [...aiResult.keywords, ...aiResult.topics];
      for (const tagName of allTags) {
        const tag = await db.tag.upsert({
          where: { name: tagName },
          create: { name: tagName, category: aiResult.topics.includes(tagName) ? 'topic' : 'default' },
          update: {}
        });
        await db.fragmentTag.upsert({
          where: { fragmentId_tagId: { fragmentId: fragment.id, tagId: tag.id } },
          create: { fragmentId: fragment.id, tagId: tag.id },
          update: {}
        });
      }

      // 关联匹配
      const associations = await findAssociations(fragment.id, aiResult.keywords, aiResult.topics);

      // 生成AI回复
      assistantContent = await generateAssistantResponse(message.trim(), aiResult, associations);
    }

    // 确定消息类型
    let messageType = 'fragment_capture';
    if (analysisResult.isConclusion) {
      messageType = 'conclusion_probe';
    } else if (assistantContent.includes('🔗')) {
      messageType = 'association_hint';
    }

    // 保存助手消息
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
        analysis: analysisResult,
        processed,
        processingMode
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
