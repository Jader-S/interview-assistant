import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!id) return NextResponse.json({ error: '缺少session id' }, { status: 400 });

  const db = getDb();
  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(id);
  if (!session) return NextResponse.json({ error: '会话不存在' }, { status: 404 });

  const messages = db.prepare(
    'SELECT role, content, created_at FROM messages WHERE session_id = ? ORDER BY id ASC'
  ).all(id);

  const result = db.prepare('SELECT * FROM results WHERE session_id = ?').get(id);

  return NextResponse.json({ session, messages, result: result || null });
}
