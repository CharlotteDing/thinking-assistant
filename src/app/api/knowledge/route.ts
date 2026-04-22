import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET /api/knowledge - 知识库视图
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const layer = searchParams.get('layer') || '';

    const where: any = {};
    if (layer) {
      where.layer = layer;
    }

    const topics = await db.knowledgeTopic.findMany({
      where,
      include: {
        fragments: {
          include: {
            processed: {
              include: {
                fragment: true
              }
            }
          }
        },
        tags: { include: { tag: true } },
        children: {
          include: {
            fragments: {
              include: {
                processed: {
                  include: {
                    fragment: true
                  }
                }
              }
            }
          }
        },
        _count: {
          select: { fragments: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    // 统计
    const stats = {
      totalTopics: await db.knowledgeTopic.count(),
      coarseTopics: await db.knowledgeTopic.count({ where: { layer: 'coarse' } }),
      fineTopics: await db.knowledgeTopic.count({ where: { layer: 'fine' } }),
      totalFragments: await db.fragment.count(),
      processedFragments: await db.processedFragment.count(),
      unorganizedFragments: await db.processedFragment.count({
        where: { topicRelations: { none: {} } }
      })
    };

    return NextResponse.json({
      success: true,
      data: { topics, stats }
    });
  } catch (error: any) {
    console.error('Knowledge get error:', error);
    return NextResponse.json(
      { success: false, error: error.message || '获取知识库失败' },
      { status: 500 }
    );
  }
}
