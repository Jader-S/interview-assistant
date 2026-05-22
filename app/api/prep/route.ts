import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { generateId } from '@/lib/uuid';
import {
  PREP_SCHEMA_VERSION,
  PREP_VERSION,
  normalizePrepInput,
  serializePrepInput,
} from '@/lib/prep';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const input = normalizePrepInput(body || {});
    const title = input.title || input.target_position || '未命名准备档案';
    const db = getDb();
    const id = generateId();

    db.prepare(`
      INSERT INTO prep_profiles (
        id, title, target_position, target_company, interview_stage,
        preparation_days, resume_text, history_highlights, learning_route, jd_text,
        version, schema_version, status, content_json
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)
    `).run(
      id,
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
    );

    const profile = db.prepare('SELECT * FROM prep_profiles WHERE id = ?').get(id);
    return NextResponse.json({ profile });
  } catch (e) {
    const message = e instanceof Error ? e.message : '创建准备档案失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET() {
  const db = getDb();
  const profiles = db.prepare(`
    SELECT
      p.*,
      (
        SELECT id FROM prep_outputs
        WHERE profile_id = p.id
        ORDER BY created_at DESC
        LIMIT 1
      ) AS latest_output_id,
      (
        SELECT status FROM prep_outputs
        WHERE profile_id = p.id
        ORDER BY created_at DESC
        LIMIT 1
      ) AS latest_output_status
    FROM prep_profiles p
    ORDER BY p.created_at DESC
  `).all();

  return NextResponse.json({ profiles });
}
