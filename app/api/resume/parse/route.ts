import { NextRequest, NextResponse } from 'next/server';
import { parseResume } from '@/lib/resume_parser';

export async function POST(req: NextRequest) {
  try {
    const { text } = await req.json();
    if (!text?.trim()) {
      return NextResponse.json({ error: '简历内容不能为空' }, { status: 400 });
    }
    const parsed = parseResume(text.trim());
    return NextResponse.json(parsed);
  } catch (e) {
    const message = e instanceof Error ? e.message : '解析简历失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
