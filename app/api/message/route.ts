import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { chat, ChatMessage } from '@/lib/minimax';
import {
  INTERVIEW_SYSTEM_PROMPT,
  INTERVIEW_END_TEMPLATE,
  buildInterviewPrompt,
} from '@/lib/prompts';

export async function POST(req: NextRequest) {
  try {
    const { sessionId, content } = await req.json();
    if (!sessionId || !content?.trim()) {
      return NextResponse.json({ error: '参数不完整' }, { status: 400 });
    }

    const db = getDb();
    const session = db.prepare('SELECT * FROM sessions WHERE id = ? AND status = ?').get(sessionId, 'active') as { id: string; resume_text: string; target_position: string; status: string } | undefined;
    if (!session) return NextResponse.json({ error: '会话不存在或已结束' }, { status: 404 });

    // Save user message
    db.prepare('INSERT INTO messages (session_id, role, content) VALUES (?, ?, ?)').run(sessionId, 'user', content.trim());

    // Build message history for AI
    const history = db.prepare(
      'SELECT role, content FROM messages WHERE session_id = ? ORDER BY id ASC'
    ).all(sessionId) as { role: string; content: string }[];

    // Check if user wants to end
    const isEnd = content.includes('结束面试') || content.includes('完成') ||
                  content.includes('面试结束') || content.includes('没有了');

    let reply: string;

    if (isEnd) {
      // Mark session as completed and get full history for final evaluation
      db.prepare("UPDATE sessions SET status = 'completed' WHERE id = ?").run(sessionId);

      // Build messages for final evaluation (exclude the system welcome)
      const fullHistory = history.filter(m => !(m.role === 'assistant' && history.indexOf(m) === 0));

      // Generate final evaluation
      const evalPrompt = INTERVIEW_END_TEMPLATE(session.resume_text, fullHistory);
      reply = await chat([
        { role: 'system', content: INTERVIEW_SYSTEM_PROMPT },
        { role: 'user', content: evalPrompt },
      ]);

      // Save final result
      const lines = reply.split('\n');
      let evalPart = '', advicePart = '', skillPart = '';
      let section = '';
      for (const line of lines) {
        if (line.includes('简历优化建议') || line.includes('简历建议')) section = 'advice';
        else if (line.includes('技能总结')) section = 'skill';
        else if (line.startsWith('【')) section = 'eval';
        else if (section === 'advice') advicePart += line + '\n';
        else if (section === 'skill') skillPart += line + '\n';
        else if (section === 'eval') evalPart += line + '\n';
      }

      db.prepare(`
        INSERT INTO results (session_id, evaluation, resume_advice, skill_summary)
        VALUES (?, ?, ?, ?)
      `).run(sessionId, evalPart.trim(), advicePart.trim(), skillPart.trim());

    } else {
      // Normal interview: build context and get AI response
      const prompt = buildInterviewPrompt(session.resume_text, session.target_position, history);
      const messages: ChatMessage[] = [
        { role: 'system', content: INTERVIEW_SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ];

      reply = await chat(messages);
    }

    // Save AI reply
    db.prepare('INSERT INTO messages (session_id, role, content) VALUES (?, ?, ?)').run(sessionId, 'assistant', reply);

    // Update session timestamp
    db.prepare("UPDATE sessions SET updated_at = datetime('now') WHERE id = ?").run(sessionId);

    return NextResponse.json({ reply, sessionStatus: isEnd ? 'completed' : 'active' });

  } catch (e) {
    const message = e instanceof Error ? e.message : '发送消息失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
