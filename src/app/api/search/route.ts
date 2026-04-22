import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET /api/search - 搜索碎片
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q') || '';

    if (!q.trim()) {
      return NextResponse.json(
        { success: false, error: '搜索关键词不能为空' },
        { status: 400 }
      );
    }

    // 在原始内容、关键词、主题、摘要中搜索
    const [contentMatches, keywordMatches, summaryMatches] = await Promise.all([
      db.fragment.findMany({
        where: { content: { contains: q } },
        include: { processed: true, tags: { include: { tag: true } } },
        take: 20
      }),
      db.processedFragment.findMany({
        where: {
          OR: [
            { keywords: { contains: q } },
            { topics: { contains: q } }
          ]
        },
        include: { fragment: true },
        take: 20
      }),
      db.processedFragment.findMany({
        where: { summary: { contains: q } },
        include: { fragment: true },
        take: 20
      })
    ]);

    // 合并去重
    const seen = new Set<string>();
    const results: any[] = [];

    const addResult = (item: any, source: string, relevance: number) => {
      const id = item.fragmentId || item.id;
      if (!seen.has(id)) {
        seen.add(id);
        results.push({
          id,
          content: item.content || item.fragment?.content,
          processed: item.processed || item,
          source,
          relevance
        });
      }
    };

    // 内容匹配最相关
    contentMatches.forEach(f => addResult(f, 'content', 1.0));
    keywordMatches.forEach(pf => addResult({ ...pf, fragmentId: pf.fragmentId, content: pf.fragment?.content }, 'keywords', 0.7));
    summaryMatches.forEach(pf => addResult({ ...pf, fragmentId: pf.fragmentId, content: pf.fragment?.content }, 'summary', 0.5));

    // 按相关度排序
    results.sort((a, b) => b.relevance - a.relevance);

    return NextResponse.json({
      success: true,
      data: results.slice(0, 30)
    });
  } catch (error: any) {
    console.error('Search error:', error);
    return NextResponse.json(
      { success: false, error: error.message || '搜索失败' },
      { status: 500 }
    );
  }
}
