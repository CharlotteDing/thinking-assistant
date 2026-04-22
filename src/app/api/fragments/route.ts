import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { analyzeFragment, findAssociations } from '@/lib/ai-processor';

// POST /api/fragments - 收集碎片
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { content, source = 'web' } = body;

    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: '内容不能为空' },
        { status: 400 }
      );
    }

    // 1. 保存原始碎片
    const fragment = await db.fragment.create({
      data: {
        content: content.trim(),
        source
      }
    });

    // 2. AI分析
    const analysis = await analyzeFragment(content.trim());

    // 3. 保存处理结果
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

    // 4. 创建标签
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

    // 5. 关联匹配
    const associations = await findAssociations(fragment.id, analysis.keywords, analysis.topics);

    return NextResponse.json({
      success: true,
      data: {
        fragment,
        processed,
        associations,
        analysis
      }
    });
  } catch (error: any) {
    console.error('Fragment creation error:', error);
    return NextResponse.json(
      { success: false, error: error.message || '创建碎片失败' },
      { status: 500 }
    );
  }
}

// GET /api/fragments - 列出碎片
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const search = searchParams.get('search') || '';
    const topic = searchParams.get('topic') || '';
    const sentiment = searchParams.get('sentiment') || '';

    const skip = (page - 1) * limit;

    // 构建查询条件
    const where: any = {};

    if (search) {
      where.content = { contains: search };
    }

    if (sentiment) {
      where.processed = { sentiment };
    }

    if (topic) {
      where.processed = {
        ...where.processed,
        topics: { contains: topic }
      };
    }

    const [fragments, total] = await Promise.all([
      db.fragment.findMany({
        where,
        include: {
          processed: true,
          tags: { include: { tag: true } }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit
      }),
      db.fragment.count({ where })
    ]);

    return NextResponse.json({
      success: true,
      data: {
        fragments,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error: any) {
    console.error('Fragment list error:', error);
    return NextResponse.json(
      { success: false, error: error.message || '获取碎片列表失败' },
      { status: 500 }
    );
  }
}
