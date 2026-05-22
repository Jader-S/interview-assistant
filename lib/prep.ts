export const PREP_SCHEMA_VERSION = 1;
export const PREP_VERSION = 1;

export const PREP_FIELDS = [
  'title',
  'target_position',
  'target_company',
  'interview_stage',
  'preparation_days',
  'resume_text',
  'history_highlights',
  'learning_route',
  'jd_text',
] as const;

export type PrepField = (typeof PREP_FIELDS)[number];

export interface PrepProfileInput {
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

export function normalizePrepInput(body: Partial<Record<PrepField, unknown>>): PrepProfileInput {
  return {
    title: textValue(body.title),
    target_position: textValue(body.target_position),
    target_company: textValue(body.target_company),
    interview_stage: textValue(body.interview_stage),
    preparation_days: numberValue(body.preparation_days, 7),
    resume_text: textValue(body.resume_text),
    history_highlights: textValue(body.history_highlights),
    learning_route: textValue(body.learning_route),
    jd_text: textValue(body.jd_text),
  };
}

export function serializePrepInput(input: PrepProfileInput): string {
  return JSON.stringify({
    title: input.title,
    target_position: input.target_position,
    target_company: input.target_company,
    interview_stage: input.interview_stage,
    preparation_days: input.preparation_days,
    resume_text: input.resume_text,
    history_highlights: input.history_highlights,
    learning_route: input.learning_route,
    jd_text: input.jd_text,
  });
}

export function parseJsonObject(raw: string): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    const extracted = extractFirstJsonObject(raw);
    if (!extracted) return { ok: false, error: '模型输出不是合法 JSON，且未找到可解析的 JSON 对象' };

    try {
      return { ok: true, value: JSON.parse(extracted) };
    } catch (e) {
      const message = e instanceof Error ? e.message : 'JSON 解析失败';
      return { ok: false, error: `模型输出 JSON 解析失败：${message}` };
    }
  }
}

export function modelName(): string {
  return process.env.MINIMAX_MODEL || 'MiniMax-Text-01';
}

function textValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function numberValue(value: unknown, fallback: number): number {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(1, Math.min(60, Math.round(number)));
}

function extractFirstJsonObject(raw: string): string | null {
  const start = raw.indexOf('{');
  if (start < 0) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < raw.length; i += 1) {
    const char = raw[i];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
      continue;
    }

    if (char === '{') depth += 1;
    if (char === '}') depth -= 1;

    if (depth === 0) {
      return raw.slice(start, i + 1);
    }
  }

  return null;
}
