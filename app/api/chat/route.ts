import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { generateId } from '@/lib/uuid';
import { chat, ChatMessage } from '@/lib/minimax';
import {
  INTERVIEW_SYSTEM_PROMPT,
  buildInterviewPrompt,
} from '@/lib/prompts';

/**
 * POST /api/chat
 * 
 * 微信回调的后端逻辑:
 * - 支持用户发文本简历 + 目标岗位 → 创建会话 → 返回面试第一题
 * 
 * 请求体:
 * {
 *   resume: string;       // 简历文本
 *   position?: string;   // 目标岗位，默认"技术岗"
 * }
 * 
 * 返回:
 * {
 *   sessionId: string;   // 会话ID
 *   reply: string;       // AI回复（欢迎语+第一题）
 *   sessionStatus: 'active' | 'completed';
 * }
 */
export async function POST(req: NextRequest) {
  try {
    const { resume, position } = await req.json();
    
    if (!resume?.trim()) {
      return NextResponse.json({ error: '简历内容不能为空' }, { status: 400 });
    }

    const db = getDb();
    const sessionId = generateId();
    const targetPosition = (position || '技术岗').trim();

    // 创建会话
    db.prepare(`
      INSERT INTO sessions (id, resume_text, target_position, status)
      VALUES (?, ?, ?, 'active')
    `).run(sessionId, resume.trim(), targetPosition);

    // 构建开场 prompt
    const prompt = buildInterviewPrompt(resume.trim(), targetPosition, []);
    const messages: ChatMessage[] = [
      { role: 'system', content: INTERVIEW_SYSTEM_PROMPT },
      { role: 'user', content: prompt },
    ];

    const reply = await chat(messages);

    // 保存 AI 欢迎回复
    db.prepare(`
      INSERT INTO messages (session_id, role, content)
      VALUES (?, 'assistant', ?)
    `).run(sessionId, reply);

    return NextResponse.json({
      sessionId,
      reply,
      sessionStatus: 'active',
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : '创建面试会话失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
