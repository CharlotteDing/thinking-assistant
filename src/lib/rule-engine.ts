// 规则引擎 - 免费版处理碎片的方式，不调用AI
// 优点：零成本、即时响应
// 缺点：不如AI精准

export interface RuleBasedResult {
  keywords: string[];
  topics: string[];
  sentiment: string;
  summary: string;
  isConclusion: boolean;
  conclusionType: string | null;
  hiddenPremise: string | null;
  followUpQuestions: string[] | null;
}

// 结论触发词
const CONCLUSION_PHRASES = [
  '我决定了', '我决定', '我觉得应该', '我的结论是', '我确信',
  '毫无疑问', '一定', '必须', '终于明白了', '想清楚了',
  '我认定', '重要的是', '关键在于', '核心是'
];

// 情感词典
const SENTIMENT_KEYWORDS: Record<string, string[]> = {
  positive: ['开心', '高兴', '快乐', '好', '喜欢', '爱', '希望', '向往', '感激', '享受', '成功', '突破', '美好', '温暖', '满足'],
  negative: ['难过', '伤心', '焦虑', '烦', '讨厌', '害怕', '担心', '累', '崩溃', '无力', '失望', '愤怒', '孤独', '迷茫', '压力'],
  confused: ['困惑', '纠结', '犹豫', '不确定', '搞不懂', '矛盾', '说不清', '模糊', '混乱', '不知道', '怎么办']
};

// 主题关键词映射
const TOPIC_KEYWORDS: Record<string, string[]> = {
  '工作': ['工作', '公司', '老板', '同事', '项目', '加班', '升职', '离职', '方案', '会议', 'KPI'],
  '自我认知': ['自我', '我是什么', '性格', '优势', '缺点', '价值观', '认同', '存在', '意义'],
  '人际关系': ['朋友', '关系', '家人', '恋爱', '讨好', '付出', '边界', '信任', '冲突'],
  '生活方式': ['生活', '极简', '习惯', '跑步', '运动', '读书', '旅行', '做饭', '作息'],
  '创造力': ['灵感', '创意', '想法', '设计', '写作', '艺术', '音乐', '美学'],
  '健康': ['失眠', '焦虑', '情绪', '压力', '疲劳', '身体', '睡眠', '运动'],
  '财务': ['钱', '收入', '消费', '存款', '投资', '房租', '花销'],
  '成长': ['学习', '进步', '成长', '突破', '改变', '挑战', '习惯', '坚持'],
  '情感': ['喜欢', '爱', '想念', '遗憾', '心动', '失恋', '暗恋', '孤独']
};

// 追问模板
const FOLLOW_UP_TEMPLATES = [
  '你这个结论的前提是什么？有没有隐含假设？',
  '你依据了什么信息得出这个结论？',
  '有没有可能反过来也成立？有没有反例？',
  '这个结论在什么条件下会失效？',
  '如果这个结论成立，你接下来会做什么？'
];

// 中文分词（简单按标点和常用词切分）
function simpleTokenize(text: string): string[] {
  // 去除标点，按空格和常见分隔符切分
  const cleaned = text.replace(/[，。！？、；：""''（）\[\]{},.!?;:'"()\s]+/g, '|');
  return cleaned.split('|').filter(t => t.length > 0 && t.length < 10);
}

export function analyzeFragmentByRules(content: string): RuleBasedResult {
  // 1. 提取关键词（简单分词 + 过滤停用词）
  const stopWords = new Set(['的', '了', '是', '在', '我', '有', '和', '就', '不', '人', '都', '一', '一个', '上', '也', '很', '到', '说', '要', '去', '你', '会', '着', '没有', '看', '好', '自己', '这', '那', '他', '她', '它', '们', '什么', '怎么', '哪', '这个', '那个', '但', '但是', '还', '还是', '又', '而', '而且', '如果', '因为', '所以', '虽然', '只是', '可以', '能', '能不', '应该']);
  const tokens = simpleTokenize(content);
  const keywords = tokens.filter(t => !stopWords.has(t)).slice(0, 8);

  // 2. 匹配主题
  const topics: string[] = [];
  for (const [topic, kws] of Object.entries(TOPIC_KEYWORDS)) {
    if (kws.some(kw => content.includes(kw))) {
      topics.push(topic);
    }
  }
  if (topics.length === 0) topics.push('日常');

  // 3. 情感判断
  let sentiment = 'neutral';
  let maxScore = 0;
  for (const [s, kws] of Object.entries(SENTIMENT_KEYWORDS)) {
    const score = kws.filter(kw => content.includes(kw)).length;
    if (score > maxScore) {
      maxScore = score;
      sentiment = s;
    }
  }

  // 4. 判断是否为结论
  const isConclusion = CONCLUSION_PHRASES.some(phrase => content.includes(phrase));
  let conclusionType: string | null = null;
  if (isConclusion) {
    if (content.includes('决定') || content.includes('必须') || content.includes('一定')) {
      conclusionType = 'decision';
    } else if (content.includes('觉得') || content.includes('认为') || content.includes('应该')) {
      conclusionType = 'opinion';
    } else if (content.includes('明白') || content.includes('想通') || content.includes('关键')) {
      conclusionType = 'insight';
    } else {
      conclusionType = 'opinion';
    }
  }

  // 5. 隐含前提推断（简单规则）
  let hiddenPremise: string | null = null;
  if (isConclusion) {
    if (content.includes('不再') || content.includes('不')) {
      hiddenPremise = '之前存在相反的行为或状态';
    }
    if (content.includes('应该')) {
      hiddenPremise = '当前状态与应该的状态存在差距';
    }
    if (content.includes('决定')) {
      hiddenPremise = '之前在犹豫或处于被动状态';
    }
  }

  // 6. 追问问题（结论型才生成）
  const followUpQuestions = isConclusion ? FOLLOW_UP_TEMPLATES : null;

  // 7. 摘要（取前50字 + 省略）
  const summary = content.length > 50 ? content.slice(0, 50) + '...' : content;

  return {
    keywords,
    topics,
    sentiment,
    summary,
    isConclusion,
    conclusionType,
    hiddenPremise,
    followUpQuestions
  };
}

// 生成规则引擎的回复（免费版）
export function generateRuleBasedResponse(
  content: string,
  analysis: RuleBasedResult,
  associations: Array<{ content: string; topics: string; relevance: number }>
): string {
  let response = '';

  if (analysis.isConclusion && analysis.followUpQuestions) {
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
    response = `📝 已记录。`;
    if (analysis.topics.length > 0) {
      response += ` 主题：${analysis.topics.join('、')}`;
    }
  }

  if (associations.length > 0) {
    response += `\n\n🔗 你之前有过相关的碎片，要不要看一眼？\n`;
    associations.forEach((a, i) => {
      response += `${i + 1}. "${a.content.slice(0, 50)}${a.content.length > 50 ? '...' : ''}" (${a.topics})\n`;
    });
  }

  // 免费版标识
  response += `\n\n---\n*🆓 由规则引擎处理 | 升级Pro解锁AI深度分析*`;

  return response;
}
