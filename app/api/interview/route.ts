import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { generateId } from '@/lib/uuid';

export async function POST(req: NextRequest) {
  try {
    const { resume, position } = await req.json();
    if (!resume?.trim()) {
      return NextResponse.json({ error: '简历内容不能为空' }, { status: 400 });
    }

    const db = getDb();
    const id = generateId();

    db.prepare(`
      INSERT INTO sessions (id, resume_text, target_position, status)
      VALUES (?, ?, ?, 'active')
    `).run(id, resume.trim(), (position || '技术岗').trim());

    // Add system welcome message
    db.prepare(`
      INSERT INTO messages (session_id, role, content)
      VALUES (?, 'assistant', ?)
    `).run(id, '你好！我是AI面试官。请简单介绍一下你自己，以及你应聘的目标岗位是什么？');

    return NextResponse.json({ id, sessionId: id });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : '创建面试失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const all = searchParams.get('all');
  const id = searchParams.get('id');

  const db = getDb();

  if (all === '1') {
    const sessions = db.prepare(
      'SELECT * FROM sessions ORDER BY created_at ASC'
    ).all();

    return NextResponse.json({ sessions });
  }

  if (!id) return NextResponse.json({ error: '缺少session id' }, { status: 400 });

  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(id);
  if (!session) return NextResponse.json({ error: '会话不存在' }, { status: 404 });

  const messages = db.prepare(
    'SELECT role, content, created_at FROM messages WHERE session_id = ? ORDER BY id ASC'
  ).all(id);

  const result = db.prepare('SELECT * FROM results WHERE session_id = ?').get(id);

  return NextResponse.json({ session, messages, result: result || null });
}
