import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { generateId } from '@/lib/uuid';

interface PrepProfileRow {
  id: string;
  resume_text: string;
  target_position: string;
  title: string;
}

interface PrepOutputRow {
  id: string;
  content_json: string;
  status: string;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const requestedOutputId = typeof body?.outputId === 'string' ? body.outputId : '';
    const db = getDb();
    const profile = db.prepare('SELECT * FROM prep_profiles WHERE id = ?').get(id) as PrepProfileRow | undefined;
    if (!profile) return NextResponse.json({ error: '准备档案不存在' }, { status: 404 });

    const output = requestedOutputId
      ? db.prepare('SELECT * FROM prep_outputs WHERE id = ? AND profile_id = ?').get(requestedOutputId, id) as PrepOutputRow | undefined
      : db.prepare(`
          SELECT * FROM prep_outputs
          WHERE profile_id = ? AND status = 'completed'
          ORDER BY created_at DESC
          LIMIT 1
        `).get(id) as PrepOutputRow | undefined;

    const content = parseOutputContent(output?.content_json || '{}');
    const interviewPlan = content?.mock_interview_plan || null;
    const opening = typeof interviewPlan?.opening === 'string' && interviewPlan.opening.trim()
      ? interviewPlan.opening.trim()
      : `你好！我们将基于「${profile.title || profile.target_position || '面试准备档案'}」开始模拟面试。请先做一个简短自我介绍。`;

    const sessionId = generateId();
    db.prepare(`
      INSERT INTO sessions (
        id, resume_text, target_position, status,
        prep_profile_id, prep_output_id, interview_mode, interview_plan_json
      )
      VALUES (?, ?, ?, 'active', ?, ?, ?, ?)
    `).run(
      sessionId,
      profile.resume_text || '',
      profile.target_position || '技术岗',
      id,
      output?.id || null,
      'prep_mock',
      interviewPlan ? JSON.stringify(interviewPlan) : null,
    );

    db.prepare(`
      INSERT INTO messages (session_id, role, content)
      VALUES (?, 'assistant', ?)
    `).run(sessionId, opening);

    return NextResponse.json({ id: sessionId, sessionId });
  } catch (e) {
    const message = e instanceof Error ? e.message : '创建模拟面试失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function parseOutputContent(raw: string): { mock_interview_plan?: { opening?: string } } | null {
  try {
    const value = JSON.parse(raw);
    return value && typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
}
