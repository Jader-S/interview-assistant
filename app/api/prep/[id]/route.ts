import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import {
  PREP_SCHEMA_VERSION,
  PREP_VERSION,
  normalizePrepInput,
  serializePrepInput,
} from '@/lib/prep';

interface PrepProfileRow {
  id: string;
  title: string;
  target_position: string;
  target_company: string;
  interview_stage: string;
  preparation_days: number;
  resume_text: string;
  history_highlights: string;
  learning_route: string;
  jd_text: string;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  const profile = db.prepare('SELECT * FROM prep_profiles WHERE id = ?').get(id);
  if (!profile) return NextResponse.json({ error: '准备档案不存在' }, { status: 404 });

  const outputs = db.prepare(`
    SELECT * FROM prep_outputs
    WHERE profile_id = ?
    ORDER BY created_at DESC
  `).all(id);

  return NextResponse.json({ profile, outputs, latestOutput: outputs[0] || null });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    const existing = db.prepare('SELECT * FROM prep_profiles WHERE id = ?').get(id) as PrepProfileRow | undefined;
    if (!existing) return NextResponse.json({ error: '准备档案不存在' }, { status: 404 });

    const body = await req.json();
    const input = normalizePrepInput({ ...existing, ...(body || {}) });
    const title = input.title || input.target_position || '未命名准备档案';

    db.prepare(`
      UPDATE prep_profiles
      SET
        title = ?,
        target_position = ?,
        target_company = ?,
        interview_stage = ?,
        preparation_days = ?,
        resume_text = ?,
        history_highlights = ?,
        learning_route = ?,
        jd_text = ?,
        version = ?,
        schema_version = ?,
        status = 'draft',
        content_json = ?,
        raw_text = '',
        model = '',
        error_message = '',
        updated_at = datetime('now')
      WHERE id = ?
    `).run(
      title,
      input.target_position,
      input.target_company,
      input.interview_stage,
      input.preparation_days,
      input.resume_text,
      input.history_highlights,
      input.learning_route,
      input.jd_text,
      PREP_VERSION,
      PREP_SCHEMA_VERSION,
      serializePrepInput({ ...input, title }),
      id,
    );

    const profile = db.prepare('SELECT * FROM prep_profiles WHERE id = ?').get(id);
    return NextResponse.json({ profile });
  } catch (e) {
    const message = e instanceof Error ? e.message : '更新准备档案失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
