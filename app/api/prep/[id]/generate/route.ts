import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { chat, ChatMessage } from '@/lib/minimax';
import { PREP_SYSTEM_PROMPT, buildPrepPrompt, PrepPromptInput } from '@/lib/prompts';
import { generateId } from '@/lib/uuid';
import {
  PREP_SCHEMA_VERSION,
  PREP_VERSION,
  modelName,
  parseJsonObject,
} from '@/lib/prep';

const REQUIRED_KEYS = [
  'summary',
  'self_introduction',
  'project_story_bank',
  'tech_review_route',
  'frequent_questions',
  'battle_cards',
  'mock_interview_plan',
];

interface PrepProfileRow extends PrepPromptInput {
  id: string;
}

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  const profile = db.prepare('SELECT * FROM prep_profiles WHERE id = ?').get(id) as PrepProfileRow | undefined;
  if (!profile) return NextResponse.json({ error: '准备档案不存在' }, { status: 404 });

  const outputId = generateId();
  const model = modelName();

  db.prepare(`
    INSERT INTO prep_outputs (
      id, profile_id, version, schema_version, status, model
    )
    VALUES (?, ?, ?, ?, 'pending', ?)
  `).run(outputId, id, PREP_VERSION, PREP_SCHEMA_VERSION, model);

  try {
    const messages: ChatMessage[] = [
      { role: 'system', content: PREP_SYSTEM_PROMPT },
      { role: 'user', content: buildPrepPrompt(profile) },
    ];
    const rawText = await chat(messages);
    const parsed = parseJsonObject(rawText);

    if (!parsed.ok) {
      markFailed(db, id, outputId, rawText, model, parsed.error);
      const output = db.prepare('SELECT * FROM prep_outputs WHERE id = ?').get(outputId);
      return NextResponse.json({ error: parsed.error, output, outputId }, { status: 500 });
    }

    const content = parsed.value;
    const schemaError = validatePrepOutput(content);
    if (schemaError) {
      markFailed(db, id, outputId, rawText, model, schemaError);
      const output = db.prepare('SELECT * FROM prep_outputs WHERE id = ?').get(outputId);
      return NextResponse.json({ error: schemaError, output, outputId }, { status: 500 });
    }

    const contentJson = JSON.stringify(content);
    db.prepare(`
      UPDATE prep_outputs
      SET status = 'completed', content_json = ?, raw_text = ?, model = ?, error_message = ''
      WHERE id = ?
    `).run(contentJson, rawText, model, outputId);

    db.prepare(`
      UPDATE prep_profiles
      SET status = 'generated', raw_text = ?, model = ?, error_message = '', updated_at = datetime('now')
      WHERE id = ?
    `).run(rawText, model, id);

    const output = db.prepare('SELECT * FROM prep_outputs WHERE id = ?').get(outputId);
    return NextResponse.json({ output, content });
  } catch (e) {
    const message = e instanceof Error ? e.message : '生成准备方案失败';
    markFailed(db, id, outputId, '', model, message);
    const output = db.prepare('SELECT * FROM prep_outputs WHERE id = ?').get(outputId);
    return NextResponse.json({ error: message, output, outputId }, { status: 500 });
  }
}

function validatePrepOutput(value: unknown): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return '模型输出 JSON 顶层必须是对象';
  }

  const missing = REQUIRED_KEYS.filter(key => !(key in value));
  return missing.length > 0 ? `模型输出缺少字段：${missing.join(', ')}` : null;
}

function markFailed(
  db: ReturnType<typeof getDb>,
  profileId: string,
  outputId: string,
  rawText: string,
  model: string,
  errorMessage: string,
) {
  db.prepare(`
    UPDATE prep_outputs
    SET status = 'failed', raw_text = ?, model = ?, error_message = ?
    WHERE id = ?
  `).run(rawText, model, errorMessage, outputId);

  db.prepare(`
    UPDATE prep_profiles
    SET status = 'failed', raw_text = ?, model = ?, error_message = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(rawText, model, errorMessage, profileId);
}
