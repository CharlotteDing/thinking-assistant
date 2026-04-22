import ZAI from 'z-ai-web-dev-sdk';
import { db } from '@/lib/db';

// AI分析结果接口
export interface FragmentAnalysis {
  keywords: string[];
  topics: string[];
  sentiment: string;
  summary: string;
  isConclusion: boolean;
  conclusionType: string | null;
  hiddenPremise: string | null;
  followUpQuestions: string[] | null;
}

// 调用LLM分析碎片内容
export async function analyzeFragment(content: string): Promise<FragmentAnalysis> {
  const zai = await ZAI.create();

  const completion = await zai.chat.completions.create({
    messages: [
      {
        role: 'system',
        content: `你是一个"显化思考助手"，帮助用户把碎片化的想法结构化。分析用户输入，按以下格式返回JSON：
{
  "keywords": ["关键词1", "关键词2"],
  "topics": ["主题1", "主题2"],
  "sentiment": "positive|negative|neutral|confused",
  "summary": "一句话摘要",
  "isConclusion": true/false,
  "conclusionType": "decision|opinion|insight|plan|null",
  "hiddenPremise": "隐含前提描述或null",
  "followUpQuestions": ["问题1", "问题2"] 或 null
}

判断isConclusion的标准：用户表达了一个完整的、带有判断或决定的观点，而不仅仅是碎片化的感想。
如果是成型结论，必须生成追问问题，涵盖以下维度各至少一个：
1. 前提追问：这个结论的前提是什么？有没有隐含假设？
2. 证据追问：依据了什么信息得出这个结论？
3. 反面追问：有没有可能反过来也成立？有没有反例？
4. 边界追问：这个结论在什么条件下会失效？
5. 行动追问：如果这个结论成立，接下来会做什么？

只返回JSON，不要任何其他文字。`
      },
      {
        role: 'user',
        content
      }
    ],
    temperature: 0.3
  });

  const responseText = completion.choices[0]?.message?.content || '';

  try {
    // 尝试提取JSON（可能被markdown代码块包裹）
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        keywords: parsed.keywords || [],
        topics: parsed.topics || [],
        sentiment: parsed.sentiment || 'neutral',
        summary: parsed.summary || '',
        isConclusion: parsed.isConclusion || false,
        conclusionType: parsed.conclusionType || null,
        hiddenPremise: parsed.hiddenPremise || null,
        followUpQuestions: parsed.followUpQuestions || null
      };
    }
  } catch (e) {
    console.error('Failed to parse AI response:', e);
  }

  // 降级处理
  return {
    keywords: [],
    topics: [],
    sentiment: 'neutral',
    summary: content.slice(0, 100),
    isConclusion: false,
    conclusionType: null,
    hiddenPremise: null,
    followUpQuestions: null
  };
}

// 关联匹配：基于关键词重叠查找历史碎片
export async function findAssociations(fragmentId: string, keywords: string[], topics: string[]): Promise<Array<{
  id: string;
  content: string;
  summary: string;
  topics: string;
  relevance: number;
}>> {
  if (keywords.length === 0 && topics.length === 0) return [];

  // 获取所有已处理的碎片（排除当前碎片）
  const processed = await db.processedFragment.findMany({
    where: {
      fragmentId: { not: fragmentId }
    },
    include: {
      fragment: true
    },
    take: 200 // MVP限制，避免全表扫描
  });

  // 计算关键词重叠度
  const scored = processed.map(pf => {
    const existingKeywords = pf.keywords.split(',').map(k => k.trim().toLowerCase());
    const existingTopics = pf.topics.split(',').map(t => t.trim().toLowerCase());
    const currentKeywords = keywords.map(k => k.toLowerCase());
    const currentTopics = topics.map(t => t.toLowerCase());

    const keywordOverlap = existingKeywords.filter(k => currentKeywords.includes(k)).length;
    const topicOverlap = existingTopics.filter(t => currentTopics.includes(t)).length;

    const maxKeywords = Math.max(existingKeywords.length, currentKeywords.length) || 1;
    const maxTopics = Math.max(existingTopics.length, currentTopics.length) || 1;

    const relevance = (keywordOverlap / maxKeywords) * 0.6 + (topicOverlap / maxTopics) * 0.4;

    return {
      id: pf.fragmentId,
      content: pf.fragment.content,
      summary: pf.summary,
      topics: pf.topics,
      relevance
    };
  });

  // 返回关联度 > 0.2 的结果
  return scored
    .filter(s => s.relevance > 0.2)
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, 5);
}

// 生成助手的回复
export async function generateAssistantResponse(
  content: string,
  analysis: FragmentAnalysis,
  associations: Array<{ content: string; summary: string; topics: string; relevance: number }>
): Promise<string> {
  let response = '';

  if (analysis.isConclusion && analysis.followUpQuestions) {
    // 结论追问模式
    response = `💡 我捕捉到你说了一个成型的结论。让我帮你显化一下思考过程：\n\n`;
    if (analysis.hiddenPremise) {
      response += `🔍 **隐含前提**：${analysis.hiddenPremise}\n\n`;
    }
    response += `📌 **追问环节**：\n`;
    analysis.followUpQuestions.forEach((q, i) => {
      response += `${i + 1}. ${q}\n`;
    });
    response += `\n试着回答这些问题，你的思考会更清晰。`;
  } else {
    // 碎片收集模式 - 静默确认
    response = `📝 已记录。`;
    if (analysis.topics.length > 0) {
      response += ` 主题：${analysis.topics.join('、')}`;
    }
  }

  // 关联唤醒
  if (associations.length > 0) {
    response += `\n\n🔗 你之前有过相关的碎片，要不要看一眼？\n`;
    associations.forEach((a, i) => {
      response += `${i + 1}. "${a.content.slice(0, 50)}${a.content.length > 50 ? '...' : ''}" (${a.topics})\n`;
    });
  }

  return response;
}

// 自动组织知识库
export async function autoOrganizeKnowledge(): Promise<{
  topicsCreated: number;
  fragmentsOrganized: number;
}> {
  const zai = await ZAI.create();

  // 获取所有未归类的碎片
  const processedFragments = await db.processedFragment.findMany({
    include: {
      fragment: true,
      topicRelations: true
    }
  });

  // 过滤出未归入任何主题的碎片
  const unorganized = processedFragments.filter(pf => pf.topicRelations.length === 0);

  if (unorganized.length === 0) {
    return { topicsCreated: 0, fragmentsOrganized: 0 };
  }

  // 用LLM聚类
  const fragmentData = unorganized.map(pf => ({
    id: pf.fragmentId,
    content: pf.fragment.content.slice(0, 200),
    keywords: pf.keywords,
    topics: pf.topics,
    summary: pf.summary
  }));

  const completion = await zai.chat.completions.create({
    messages: [
      {
        role: 'system',
        content: `你是一个知识管理专家。将以下碎片按照主题进行归类，返回JSON格式：
{
  "topics": [
    {
      "name": "主题名称",
      "description": "主题描述",
      "layer": "coarse",
      "fragmentIds": ["id1", "id2"]
    }
  ]
}

尽量合并相似主题，粗粒度主题数量控制在3-10个。只返回JSON。`
      },
      {
        role: 'user',
        content: JSON.stringify(fragmentData)
      }
    ],
    temperature: 0.2
  });

  const responseText = completion.choices[0]?.message?.content || '';
  let topicsCreated = 0;
  let fragmentsOrganized = 0;

  try {
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);

      for (const topicData of parsed.topics || []) {
        // 创建或查找主题
        let topic = await db.knowledgeTopic.findFirst({
          where: { name: topicData.name }
        });

        if (!topic) {
          topic = await db.knowledgeTopic.create({
            data: {
              name: topicData.name,
              description: topicData.description || '',
              layer: topicData.layer || 'coarse'
            }
          });
          topicsCreated++;
        }

        // 关联碎片
        for (const fid of topicData.fragmentIds || []) {
          const pf = await db.processedFragment.findUnique({ where: { fragmentId: fid } });
          if (pf) {
            await db.topicFragment.upsert({
              where: {
                topicId_fragmentId: { topicId: topic.id, fragmentId: fid }
              },
              create: {
                topicId: topic.id,
                fragmentId: fid,
                relevance: 1.0
              },
              update: {
                relevance: 1.0
              }
            });
            fragmentsOrganized++;
          }
        }
      }
    }
  } catch (e) {
    console.error('Failed to parse organization response:', e);
  }

  return { topicsCreated, fragmentsOrganized };
}
