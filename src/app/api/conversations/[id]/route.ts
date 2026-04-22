import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET /api/conversations/[id] - 获取对话详情
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const conversation = await db.conversation.findUnique({
      where: { id },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' }
        }
      }
    });

    if (!conversation) {
      return NextResponse.json(
        { success: false, error: '对话不存在' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: conversation
    });
  } catch (error: any) {
    console.error('Conversation get error:', error);
    return NextResponse.json(
      { success: false, error: error.message || '获取对话失败' },
      { status: 500 }
    );
  }
}

// DELETE /api/conversations/[id] - 删除对话
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    await db.conversation.delete({
      where: { id }
    });

    return NextResponse.json({
      success: true,
      data: { id }
    });
  } catch (error: any) {
    console.error('Conversation delete error:', error);
    return NextResponse.json(
      { success: false, error: error.message || '删除对话失败' },
      { status: 500 }
    );
  }
}
