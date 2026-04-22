import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET /api/fragments/[id] - 获取单个碎片详情
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const fragment = await db.fragment.findUnique({
      where: { id },
      include: {
        processed: true,
        tags: { include: { tag: true } }
      }
    });

    if (!fragment) {
      return NextResponse.json(
        { success: false, error: '碎片不存在' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: fragment
    });
  } catch (error: any) {
    console.error('Fragment get error:', error);
    return NextResponse.json(
      { success: false, error: error.message || '获取碎片失败' },
      { status: 500 }
    );
  }
}

// DELETE /api/fragments/[id] - 删除碎片
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    await db.fragment.delete({
      where: { id }
    });

    return NextResponse.json({
      success: true,
      data: { id }
    });
  } catch (error: any) {
    console.error('Fragment delete error:', error);
    return NextResponse.json(
      { success: false, error: error.message || '删除碎片失败' },
      { status: 500 }
    );
  }
}
