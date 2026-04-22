import { NextResponse } from 'next/server';
import { autoOrganizeKnowledge } from '@/lib/ai-processor';

// POST /api/knowledge/auto-organize - 自动组织知识库
export async function POST() {
  try {
    const result = await autoOrganizeKnowledge();

    return NextResponse.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    console.error('Auto organize error:', error);
    return NextResponse.json(
      { success: false, error: error.message || '自动组织失败' },
      { status: 500 }
    );
  }
}
