import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// POST /api/demo/seed - 加载演示数据
export async function POST() {
  try {
    // 检查是否已有数据
    const existingCount = await db.fragment.count();
    if (existingCount > 0) {
      const conversations = await db.conversation.findMany({
        include: { messages: { orderBy: { createdAt: 'asc' } } },
        orderBy: { createdAt: 'desc' },
        take: 1
      });
      if (conversations.length > 0) {
        return NextResponse.json({
          success: true,
          data: {
            conversationId: conversations[0].id,
            messages: conversations[0].messages
          }
        });
      }
    }

    // 创建演示对话和碎片
    const conversation = await db.conversation.create({
      data: { title: '日常思考碎片' }
    });

    const demoData = [
      {
        content: '今天跑步的时候突然想通了一件事，我不是不想努力，是不知道往哪努力',
        source: 'web',
        processed: {
          keywords: '跑步,想通,努力,方向',
          topics: '自我认知,迷茫',
          sentiment: 'confused',
          summary: '用户在运动中意识到自己的困境不是缺乏动力而是缺乏方向',
          isConclusion: false,
          conclusionType: null,
          hiddenPremise: null,
          followUpQuestions: null
        },
        assistantContent: '📝 已记录。 主题：自我认知、迷茫',
        assistantType: 'fragment_capture'
      },
      {
        content: '最近看了一个纪录片讲北欧的极简生活，突然很向往那种状态',
        source: 'web',
        processed: {
          keywords: '纪录片,北欧,极简生活,向往',
          topics: '生活方式,极简主义',
          sentiment: 'positive',
          summary: '用户被北欧极简生活方式吸引，表达了向往之情',
          isConclusion: false,
          conclusionType: null,
          hiddenPremise: '用户可能对当前复杂的生活状态有不满',
          followUpQuestions: null
        },
        assistantContent: '📝 已记录。 主题：生活方式、极简主义\n\n🔗 你之前有过相关的碎片，要不要看一眼？\n1. "今天跑步的时候突然想通了一件事，我不是不想努力..." (自我认知、迷茫)',
        assistantType: 'association_hint'
      },
      {
        content: '我决定了，不再讨好所有人，只对值得的人付出',
        source: 'web',
        processed: {
          keywords: '决定,讨好,值得,付出',
          topics: '人际关系,自我成长',
          sentiment: 'positive',
          summary: '用户做出决定不再讨好所有人，设定人际边界',
          isConclusion: true,
          conclusionType: 'decision',
          hiddenPremise: '过去一直在讨好别人，消耗了自己的精力',
          followUpQuestions: JSON.stringify([
            '你这个结论的前提是什么？是不是之前一直在讨好别人让你很累？',
            '你依据了什么信息得出这个结论？是某件具体的事还是长期积累的感受？',
            '有没有可能反过来也成立？会不会"值得的人"的标准也会变？',
            '这个决定在什么条件下会失效？比如面对领导或家人时？',
            '如果这个结论成立，你接下来会做什么？怎么判断谁"值得"？'
          ])
        },
        assistantContent: '💡 我捕捉到你说了一个成型的结论。让我帮你显化一下思考过程：\n\n🔍 **隐含前提**：过去一直在讨好别人，消耗了自己的精力\n\n📌 **追问环节**：\n1. 你这个结论的前提是什么？是不是之前一直在讨好别人让你很累？\n2. 你依据了什么信息得出这个结论？是某件具体的事还是长期积累的感受？\n3. 有没有可能反过来也成立？会不会"值得的人"的标准也会变？\n4. 这个决定在什么条件下会失效？比如面对领导或家人时？\n5. 如果这个结论成立，你接下来会做什么？怎么判断谁"值得"？\n\n试着回答这些问题，你的思考会更清晰。',
        assistantType: 'conclusion_probe'
      },
      {
        content: '凌晨三点醒来脑子里全是明天要交的方案，但就是不想起来写',
        source: 'web',
        processed: {
          keywords: '凌晨,失眠,方案,拖延',
          topics: '工作压力,拖延症',
          sentiment: 'negative',
          summary: '用户因工作压力失眠但产生拖延行为',
          isConclusion: false,
          conclusionType: null,
          hiddenPremise: null,
          followUpQuestions: null
        },
        assistantContent: '📝 已记录。 主题：工作压力、拖延症\n\n🔗 你之前有过相关的碎片，要不要看一眼？\n1. "我决定了，不再讨好所有人，只对值得的人付出" (人际关系、自我成长)\n2. "今天跑步的时候突然想通了一件事..." (自我认知、迷茫)',
        assistantType: 'association_hint'
      }
    ];

    const messages = [];
    for (const item of demoData) {
      // 用户消息
      const userMsg = await db.message.create({
        data: {
          conversationId: conversation.id,
          role: 'user',
          content: item.content,
          messageType: 'chat'
        }
      });
      messages.push(userMsg);

      // 碎片 + 处理结果
      const fragment = await db.fragment.create({
        data: { content: item.content, source: item.source }
      });

      const pf = item.processed;
      await db.processedFragment.create({
        data: {
          fragmentId: fragment.id,
          keywords: pf.keywords,
          topics: pf.topics,
          sentiment: pf.sentiment,
          summary: pf.summary,
          isConclusion: pf.isConclusion,
          conclusionType: pf.conclusionType,
          hiddenPremise: pf.hiddenPremise,
          followUpQuestions: pf.followUpQuestions
        }
      });

      // 助手消息
      const assistantMsg = await db.message.create({
        data: {
          conversationId: conversation.id,
          role: 'assistant',
          content: item.assistantContent,
          messageType: item.assistantType,
          relatedFragmentId: fragment.id
        }
      });
      messages.push(assistantMsg);
    }

    return NextResponse.json({
      success: true,
      data: { conversationId: conversation.id, messages }
    });
  } catch (error: any) {
    console.error('Demo seed error:', error);
    return NextResponse.json(
      { success: false, error: error.message || '加载演示数据失败' },
      { status: 500 }
    );
  }
}
