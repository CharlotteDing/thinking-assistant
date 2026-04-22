import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET /api/conversations - 列出对话
export async function GET() {
  try {
    const conversations = await db.conversation.findMany({
      orderBy: { updatedAt: 'desc' },
      include: {
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1
        },
        _count: {
          select: { messages: true }
        }
      }
    });

    return NextResponse.json({
      success: true,
      data: conversations
    });
  } catch (error: any) {
    console.error('Conversations list error:', error);
    return NextResponse.json(
      { success: false, error: error.message || '获取对话列表失败' },
      { status: 500 }
    );
  }
}
