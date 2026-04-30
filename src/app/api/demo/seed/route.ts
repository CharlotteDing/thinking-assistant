import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// POST /api/demo/seed - 加载演示数据（丰富版）
export async function POST() {
  try {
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

    const conversation = await db.conversation.create({
      data: { title: '日常思考碎片' }
    });

    // 12条演示数据：覆盖工作、生活、情感、创意、健康等多个主题
    const demoData = [
      {
        content: '今天跑步的时候突然想通了一件事，我不是不想努力，是不知道往哪努力',
        source: 'web',
        processed: {
          keywords: '跑步,想通,努力,方向',
          topics: '自我认知,迷茫',
          sentiment: 'confused',
          summary: '用户在运动中意识到自己的困境不是缺乏动力而是缺乏方向',
          isConclusion: false, conclusionType: null, hiddenPremise: null, followUpQuestions: null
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
          isConclusion: false, conclusionType: null, hiddenPremise: '用户可能对当前复杂的生活状态有不满', followUpQuestions: null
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
          isConclusion: true, conclusionType: 'decision',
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
        source: 'feishu',
        processed: {
          keywords: '凌晨,失眠,方案,拖延',
          topics: '工作压力,拖延症',
          sentiment: 'negative',
          summary: '用户因工作压力失眠但产生拖延行为',
          isConclusion: false, conclusionType: null, hiddenPremise: null, followUpQuestions: null
        },
        assistantContent: '📝 已记录。 主题：工作压力、拖延症\n\n🔗 你之前有过相关的碎片，要不要看一眼？\n1. "我决定了，不再讨好所有人..." (人际关系、自我成长)\n2. "今天跑步的时候突然想通了一件事..." (自我认知、迷茫)',
        assistantType: 'association_hint'
      },
      {
        content: '周末去了一家隐藏在胡同里的咖啡馆，老板是个退休的音乐老师',
        source: 'web',
        processed: {
          keywords: '咖啡馆,胡同,退休,音乐老师',
          topics: '生活方式,探索',
          sentiment: 'positive',
          summary: '用户发现了一家独特的咖啡馆，由退休音乐老师经营',
          isConclusion: false, conclusionType: null, hiddenPremise: null, followUpQuestions: null
        },
        assistantContent: '📝 已记录。 主题：生活方式、探索',
        assistantType: 'fragment_capture'
      },
      {
        content: '听完那期播客之后我确信：创造力不是天赋，是一种可以训练的思维方式',
        source: 'web',
        processed: {
          keywords: '播客,创造力,天赋,训练,思维方式',
          topics: '创造力,自我成长',
          sentiment: 'positive',
          summary: '用户确信创造力是可训练的思维方式而非天赋',
          isConclusion: true, conclusionType: 'insight',
          hiddenPremise: '之前认为创造力是天赋，自己可能"没有天赋"',
          followUpQuestions: JSON.stringify([
            '这个观点的前提是什么？你之前是不是也觉得创造力是天赋？',
            '播客里举了什么证据来支撑"创造力可训练"？',
            '有没有反例？那些公认的天才怎么解释？',
            '如果创造力可训练，什么条件下训练会失效？',
            '你接下来打算怎么训练你的创造力？'])
        },
        assistantContent: '💡 我捕捉到你说了一个成型的结论。让我帮你显化一下思考过程：\n\n🔍 **隐含前提**：之前认为创造力是天赋，自己可能"没有天赋"\n\n📌 **追问环节**：\n1. 这个观点的前提是什么？你之前是不是也觉得创造力是天赋？\n2. 播客里举了什么证据来支撑"创造力可训练"？\n3. 有没有反例？那些公认的天才怎么解释？\n4. 如果创造力可训练，什么条件下训练会失效？\n5. 你接下来打算怎么训练你的创造力？\n\n试着回答这些问题，你的思考会更清晰。',
        assistantType: 'conclusion_probe'
      },
      {
        content: '今天冥想的时候突然意识到我一直在逃避和父亲的关系',
        source: 'web',
        processed: {
          keywords: '冥想,逃避,父亲,关系',
          topics: '人际关系,情感',
          sentiment: 'confused',
          summary: '用户在冥想中意识到自己一直在逃避与父亲的关系问题',
          isConclusion: false, conclusionType: null, hiddenPremise: '存在未解决的家庭关系问题', followUpQuestions: null
        },
        assistantContent: '📝 已记录。 主题：人际关系、情感\n\n🔗 你之前有过相关的碎片，要不要看一眼？\n1. "我决定了，不再讨好所有人..." (人际关系、自我成长)',
        assistantType: 'association_hint'
      },
      {
        content: '周末一个人去了海边，听着浪声突然觉得很平静',
        source: 'web',
        processed: {
          keywords: '海边,浪声,平静,独处',
          topics: '生活方式,情感',
          sentiment: 'positive',
          summary: '用户独自去海边，在自然声音中获得了内心平静',
          isConclusion: false, conclusionType: null, hiddenPremise: null, followUpQuestions: null
        },
        assistantContent: '📝 已记录。 主题：生活方式、情感\n\n🔗 你之前有过相关的碎片，要不要看一眼？\n1. "周末去了一家隐藏在胡同里的咖啡馆..." (生活方式、探索)\n2. "今天冥想的时候突然意识到..." (人际关系、情感)',
        assistantType: 'association_hint'
      },
      {
        content: '学了一个月吉他，终于能完整弹一首歌了，虽然还很粗糙',
        source: 'web',
        processed: {
          keywords: '吉他,学习,弹歌,坚持',
          topics: '创造力,成长',
          sentiment: 'positive',
          summary: '用户坚持学习吉他一个月取得阶段性成果，虽有不足但感到进步',
          isConclusion: false, conclusionType: null, hiddenPremise: null, followUpQuestions: null
        },
        assistantContent: '📝 已记录。 主题：创造力、成长',
        assistantType: 'fragment_capture'
      },
      {
        content: '我觉得关键不是时间管理，是精力管理，精力耗尽了再多的时间也没用',
        source: 'feishu',
        processed: {
          keywords: '时间管理,精力管理,耗尽,效率',
          topics: '自我认知,成长',
          sentiment: 'neutral',
          summary: '用户认为精力管理比时间管理更根本，精力不足时时间再多也无效',
          isConclusion: true, conclusionType: 'insight',
          hiddenPremise: '之前一直在尝试时间管理方法但没有效果',
          followUpQuestions: JSON.stringify([
            '你这个洞察的前提是什么？是不是之前试过时间管理但效果不好？',
            '你是怎么得出"精力比时间更关键"这个结论的？',
            '有没有可能时间管理和精力管理同样重要？',
            '这个观点在什么情况下不成立？',
            '如果精力管理更重要，你接下来打算怎么管理精力？'])
        },
        assistantContent: '💡 我捕捉到你说了一个成型的结论。让我帮你显化一下思考过程：\n\n🔍 **隐含前提**：之前一直在尝试时间管理方法但没有效果\n\n📌 **追问环节**：\n1. 你这个洞察的前提是什么？是不是之前试过时间管理但效果不好？\n2. 你是怎么得出"精力比时间更关键"这个结论的？\n3. 有没有可能时间管理和精力管理同样重要？\n4. 这个观点在什么情况下不成立？\n5. 如果精力管理更重要，你接下来打算怎么管理精力？\n\n试着回答这些问题，你的思考会更清晰。',
        assistantType: 'conclusion_probe'
      },
      {
        content: '今天看到一句话很打动我：你不是你的想法，你是观察想法的人',
        source: 'web',
        processed: {
          keywords: '想法,观察,自我,正念',
          topics: '自我认知,正念',
          sentiment: 'positive',
          summary: '用户被"你不是你的想法"这句话触动，涉及正念觉察的理念',
          isConclusion: false, conclusionType: null, hiddenPremise: null, followUpQuestions: null
        },
        assistantContent: '📝 已记录。 主题：自我认知、正念\n\n🔗 你之前有过相关的碎片，要不要看一眼？\n1. "今天冥想的时候突然意识到我一直在逃避和父亲的关系" (人际关系、情感)\n2. "我觉得关键不是时间管理，是精力管理..." (自我认知、成长)',
        assistantType: 'association_hint'
      },
      {
        content: '连续加班两周了，身体开始发出警报信号，必须得休息了',
        source: 'feishu',
        processed: {
          keywords: '加班,身体,警报,休息',
          topics: '健康,工作压力',
          sentiment: 'negative',
          summary: '用户因连续加班身体出现警报信号，意识到必须休息',
          isConclusion: true, conclusionType: 'decision',
          hiddenPremise: '之前忽视了身体信号，把工作排在健康前面',
          followUpQuestions: JSON.stringify([
            '你说的"警报信号"具体是什么？身体在告诉你什么？',
            '你依据什么判断"必须休息"？之前有忽略过类似信号吗？',
            '有没有可能不休息也能通过其他方式缓解？',
            '什么条件下你会继续选择加班而不是休息？',
            '你接下来打算怎么休息？怎么避免再次走到这个状态？'])
        },
        assistantContent: '💡 我捕捉到你说了一个成型的结论。让我帮你显化一下思考过程：\n\n🔍 **隐含前提**：之前忽视了身体信号，把工作排在健康前面\n\n📌 **追问环节**：\n1. 你说的"警报信号"具体是什么？身体在告诉你什么？\n2. 你依据什么判断"必须休息"？之前有忽略过类似信号吗？\n3. 有没有可能不休息也能通过其他方式缓解？\n4. 什么条件下你会继续选择加班而不是休息？\n5. 你接下来打算怎么休息？怎么避免再次走到这个状态？\n\n试着回答这些问题，你的思考会更清晰。',
        assistantType: 'conclusion_probe'
      }
    ];

    const messages = [];
    for (const item of demoData) {
      const userMsg = await db.message.create({
        data: {
          conversationId: conversation.id,
          role: 'user',
          content: item.content,
          messageType: 'chat'
        }
      });
      messages.push(userMsg);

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

      // 为碎片创建标签
      const allTags = [...pf.keywords.split(','), ...pf.topics.split(',')];
      for (const tagName of allTags) {
        const trimmed = tagName.trim();
        if (!trimmed) continue;
        const tag = await db.tag.upsert({
          where: { name: trimmed },
          create: { name: trimmed, category: pf.topics.includes(trimmed) ? 'topic' : 'default' },
          update: {}
        });
        await db.fragmentTag.upsert({
          where: { fragmentId_tagId: { fragmentId: fragment.id, tagId: tag.id } },
          create: { fragmentId: fragment.id, tagId: tag.id },
          update: {}
        });
      }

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

    // 创建知识主题（让知识库页面有内容）
    const topics = [
      { name: '自我认知与成长', description: '关于自我理解、方向探索和成长洞察', layer: 'coarse', fragmentIndices: [0, 5, 9, 10] },
      { name: '人际关系与边界', description: '关于人际关系、家庭关系和边界设定', layer: 'coarse', fragmentIndices: [2, 6] },
      { name: '生活方式探索', description: '关于生活方式、极简主义和日常美好', layer: 'coarse', fragmentIndices: [1, 4, 7, 8] },
      { name: '工作与健康', description: '关于工作压力、拖延症和身体信号', layer: 'coarse', fragmentIndices: [3, 11] }
    ];

    const createdFragments = await db.fragment.findMany({ orderBy: { createdAt: 'asc' } });

    for (const topicData of topics) {
      const topic = await db.knowledgeTopic.create({
        data: {
          name: topicData.name,
          description: topicData.description,
          layer: topicData.layer
        }
      });

      for (const idx of topicData.fragmentIndices) {
        if (createdFragments[idx]) {
          const pf = await db.processedFragment.findUnique({
            where: { fragmentId: createdFragments[idx].id }
          });
          if (pf) {
            await db.topicFragment.create({
              data: {
                topicId: topic.id,
                fragmentId: pf.id,
                relevance: 0.8 + Math.random() * 0.2
              }
            });
          }
        }
      }

      // 为主题创建标签
      const topicNameTag = await db.tag.upsert({
        where: { name: topicData.name },
        create: { name: topicData.name, category: 'topic' },
        update: {}
      });
      await db.topicTag.create({
        data: { topicId: topic.id, tagId: topicNameTag.id }
      });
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
