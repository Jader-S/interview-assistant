import { NextRequest, NextResponse } from 'next/server';
import { createHmac } from 'crypto';
import { getDb } from '@/lib/db';
import { generateId } from '@/lib/uuid';
import { chat, ChatMessage } from '@/lib/minimax';
import {
  INTERVIEW_SYSTEM_PROMPT,
  INTERVIEW_END_TEMPLATE,
  buildInterviewPrompt,
} from '@/lib/prompts';

// ============================================================================
// 企业微信回调 API
// ============================================================================
// GET  /api/wechat — 验证URL（返回 echostr）
// POST /api/wechat — 接收消息并回复
//
// 支持的交互流程：
// 1. 用户发"开始面试" → 创建新会话，返回欢迎语+第一题
// 2. 用户发简历文本 → 保存到会话
// 3. 用户发其他消息 → 调用 /api/message 继续面试对话
// 4. 用户发"结束面试" → 返回面试结果
//
// 消息加解密：先用兼容模式（raw数据，不加密）跑通流程
// ============================================================================

const WECHAT_WORK_TOKEN = process.env.WECHAT_WORK_TOKEN || '';
const WECHAT_WORK_AES_KEY = process.env.WECHAT_WORK_AES_KEY || '';

// ---------------------------------------------------------------------------
// 工具函数：验证企业微信签名
// ---------------------------------------------------------------------------
function verifySignature(token: string, signature: string, timestamp: string, nonce: string): boolean {
  const arr = [token, timestamp, nonce].sort();
  const str = arr.join('');
  const expected = createHmac('sha1', str).update('').digest('hex');
  return expected === signature;
}

// ---------------------------------------------------------------------------
// 工具函数：生成企业微信回复 XML
// ---------------------------------------------------------------------------
function buildReplyXml(toUser: string, fromUser: string, content: string): string {
  const time = Math.floor(Date.now() / 1000);
  return `<xml>
<ToUserName><![CDATA[${toUser}]]></ToUserName>
<FromUserName><![CDATA[${fromUser}]]></FromUserName>
<CreateTime>${time}</CreateTime>
<MsgType><![CDATA[text]]></MsgType>
<Content><![CDATA[${content}]]></Content>
</xml>`;
}

// ---------------------------------------------------------------------------
// 工具函数：解析 XML 消息体
// ---------------------------------------------------------------------------
interface WeChatMessage {
  ToUserName: string;
  FromUserName: string;
  MsgType: string;
  Content: string;
  MsgId: string;
  AgentID?: string;
}

function parseXmlMessage(xmlStr: string): WeChatMessage | null {
  try {
    const getValue = (key: string): string => {
      const match = xmlStr.match(new RegExp(`<${key}><!\\[CDATA\\[([^\\]]*)\\]\\]></${key}>`));
      return match ? match[1] : '';
    };
    return {
      ToUserName: getValue('ToUserName'),
      FromUserName: getValue('FromUserName'),
      MsgType: getValue('MsgType'),
      Content: getValue('Content'),
      MsgId: getValue('MsgId'),
      AgentID: getValue('AgentID'),
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 内存会话管理（企业微信场景下维护 OpenID -> SessionId 映射）
// ---------------------------------------------------------------------------
const userSessionMap = new Map<string, string>(); // openId -> sessionId

function getOrCreateSession(openId: string, db: ReturnType<typeof getDb>): { sessionId: string; isNew: boolean } {
  const existing = userSessionMap.get(openId);
  if (existing) {
    const session = db.prepare('SELECT * FROM sessions WHERE id = ? AND status = ?').get(existing, 'active');
    if (session) {
      return { sessionId: existing, isNew: false };
    }
    userSessionMap.delete(openId);
  }

  const newId = generateId();
  userSessionMap.set(openId, newId);
  return { sessionId: newId, isNew: true };
}

// ---------------------------------------------------------------------------
// GET: 验证 URL（企业微信回调验证）
// ---------------------------------------------------------------------------
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const msg_signature = searchParams.get('msg_signature') || '';
  const timestamp = searchParams.get('timestamp') || '';
  const nonce = searchParams.get('nonce') || '';
  const echostr = searchParams.get('echostr') || '';

  if (!echostr) {
    return new NextResponse('Missing echostr', { status: 400 });
  }

  // 验证签名（兼容模式：如果没配token则跳过）
  if (WECHAT_WORK_TOKEN) {
    const ok = verifySignature(WECHAT_WORK_TOKEN, msg_signature, timestamp, nonce);
    if (!ok) {
      return new NextResponse('Signature verification failed', { status: 403 });
    }
  }

  // 解密 echostr（如果配置了 AES Key）
  if (WECHAT_WORK_AES_KEY) {
    try {
      const decrypted = decryptEostr(echostr, WECHAT_WORK_AES_KEY);
      return new NextResponse(decrypted, { status: 200 });
    } catch {
      return new NextResponse('Decryption failed', { status: 400 });
    }
  }

  // 兼容模式：直接返回 echostr
  return new NextResponse(echostr, { status: 200 });
}

// ---------------------------------------------------------------------------
// POST: 接收消息并回复
// ---------------------------------------------------------------------------
export async function POST(req: NextRequest) {
  const xmlStr = await req.text();

  // 解析消息
  const msg = parseXmlMessage(xmlStr);
  if (!msg || msg.MsgType !== 'text') {
    return new NextResponse('Unsupported message type', { status: 200 });
  }

  const openId = msg.FromUserName;
  const content = (msg.Content || '').trim();
  const db = getDb();

  // -------------------------------------------------------------------------
  // 场景1: 用户发"开始面试"
  // -------------------------------------------------------------------------
  if (content === '开始面试' || content === '开始' || content === '面试') {
    const { sessionId } = getOrCreateSession(openId, db);

    const reply = '你好！我是AI面试官。请简单介绍一下你自己，以及你应聘的目标岗位是什么？';

    db.prepare(`
      INSERT INTO sessions (id, resume_text, target_position, status)
      VALUES (?, '', '技术岗', 'active')
      ON CONFLICT(id) DO NOTHING
    `).run(sessionId);

    // 检查是否已有简历
    const session = db.prepare('SELECT resume_text FROM sessions WHERE id = ?').get(sessionId) as { resume_text: string } | undefined;
    const hasResume = session && session.resume_text && session.resume_text.length > 0;

    const finalReply = hasResume
      ? '你已经有面试在进行中了，请继续回答问题，或输入"结束面试"完成面试。'
      : reply;

    return new NextResponse(
      buildReplyXml(msg.FromUserName, msg.ToUserName, finalReply),
      { headers: { 'Content-Type': 'text/xml' } }
    );
  }

  // -------------------------------------------------------------------------
  // 场景2: 获取当前会话状态
  // -------------------------------------------------------------------------
  let { sessionId, isNew } = getOrCreateSession(openId, db);
  const session = db.prepare('SELECT * FROM sessions WHERE id = ? AND status = ?').get(sessionId, 'active') as {
    id: string;
    resume_text: string;
    target_position: string;
    status: string;
  } | undefined;

  // -------------------------------------------------------------------------
  // 场景3: 用户发简历文本（检测是否像简历）
  // -------------------------------------------------------------------------
  const looksLikeResume = content.includes('姓名') || content.includes('工作经历') ||
    content.includes('项目经验') || content.includes('技能') || content.includes('简历') ||
    content.length > 200;

  if (!session) {
    // 没有进行中的会话，且用户发的不是"开始面试"
    const { sessionId: newId } = getOrCreateSession(openId, db);
    sessionId = newId;
    db.prepare(`
      INSERT INTO sessions (id, resume_text, target_position, status)
      VALUES (?, ?, '技术岗', 'active')
    `).run(sessionId, looksLikeResume ? content : '');

    if (looksLikeResume) {
      const aiReply = '收到你的简历了！请问你应聘的目标岗位是什么？';
      db.prepare('INSERT INTO messages (session_id, role, content) VALUES (?, ?, ?)').run(sessionId, 'assistant', aiReply);
      return new NextResponse(
        buildReplyXml(msg.FromUserName, msg.ToUserName, aiReply),
        { headers: { 'Content-Type': 'text/xml' } }
      );
    }

    const welcome = '你好！我是AI面试官。请输入"开始面试"来启动面试流程，或直接粘贴你的简历。';
    return new NextResponse(
      buildReplyXml(msg.FromUserName, msg.ToUserName, welcome),
      { headers: { 'Content-Type': 'text/xml' } }
    );
  }

  // -------------------------------------------------------------------------
  // 场景4: 简历为空，保存简历或引导输入岗位
  // -------------------------------------------------------------------------
  if (!session.resume_text || session.resume_text.length === 0) {
    if (looksLikeResume) {
      db.prepare("UPDATE sessions SET resume_text = ? WHERE id = ?").run(content, sessionId);
      const aiReply = '简历已保存！请问你应聘的目标岗位是什么？（如：后端开发工程师、前端工程师）';
      db.prepare('INSERT INTO messages (session_id, role, content) VALUES (?, ?, ?)').run(sessionId, 'assistant', aiReply);
      return new NextResponse(
        buildReplyXml(msg.FromUserName, msg.ToUserName, aiReply),
        { headers: { 'Content-Type': 'text/xml' } }
      );
    }

    const aiReply = '请先发送你的简历内容，或者输入"开始面试"来启动面试流程。';
    return new NextResponse(
      buildReplyXml(msg.FromUserName, msg.ToUserName, aiReply),
      { headers: { 'Content-Type': 'text/xml' } }
    );
  }

  // -------------------------------------------------------------------------
  // 场景5: 目标岗位为空，保存岗位并开始面试
  // -------------------------------------------------------------------------
  if (session.target_position === '技术岗' && content && !content.includes('简历') && content.length < 200) {
    db.prepare("UPDATE sessions SET target_position = ? WHERE id = ?").run(content, sessionId);
    session.target_position = content;

    const prompt = buildInterviewPrompt(session.resume_text, content, []);
    const messages: ChatMessage[] = [
      { role: 'system', content: INTERVIEW_SYSTEM_PROMPT },
      { role: 'user', content: prompt },
    ];

    const reply = await chat(messages);
    db.prepare('INSERT INTO messages (session_id, role, content) VALUES (?, ?, ?)').run(sessionId, 'assistant', reply);

    return new NextResponse(
      buildReplyXml(msg.FromUserName, msg.ToUserName, reply),
      { headers: { 'Content-Type': 'text/xml' } }
    );
  }

  // -------------------------------------------------------------------------
  // 场景6: 正常面试对话
  // -------------------------------------------------------------------------

  // 检查是否要结束面试
  const isEnd = content.includes('结束面试') || content.includes('完成') ||
    content.includes('面试结束') || content.includes('没有了');

  // 保存用户消息
  db.prepare('INSERT INTO messages (session_id, role, content) VALUES (?, ?, ?)').run(sessionId, 'user', content);

  let reply: string;

  if (isEnd) {
    // 标记会话结束
    db.prepare("UPDATE sessions SET status = 'completed' WHERE id = ?").run(sessionId);

    const history = db.prepare(
      'SELECT role, content FROM messages WHERE session_id = ? ORDER BY id ASC'
    ).all(sessionId) as { role: string; content: string }[];

    const evalPrompt = INTERVIEW_END_TEMPLATE(session.resume_text, history);
    reply = await chat([
      { role: 'system', content: INTERVIEW_SYSTEM_PROMPT },
      { role: 'user', content: evalPrompt },
    ]);

    // 保存结果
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

    // 清理会话映射
    userSessionMap.delete(openId);

  } else {
    // 正常对话
    const history = db.prepare(
      'SELECT role, content FROM messages WHERE session_id = ? ORDER BY id ASC'
    ).all(sessionId) as { role: string; content: string }[];

    const prompt = buildInterviewPrompt(session.resume_text, session.target_position, history);
    const messages: ChatMessage[] = [
      { role: 'system', content: INTERVIEW_SYSTEM_PROMPT },
      { role: 'user', content: prompt },
    ];

    reply = await chat(messages);
  }

  // 保存 AI 回复
  db.prepare('INSERT INTO messages (session_id, role, content) VALUES (?, ?, ?)').run(sessionId, 'assistant', reply);
  db.prepare("UPDATE sessions SET updated_at = datetime('now') WHERE id = ?").run(sessionId);

  return new NextResponse(
    buildReplyXml(msg.FromUserName, msg.ToUserName, reply),
    { headers: { 'Content-Type': 'text/xml' } }
  );
}

// ---------------------------------------------------------------------------
// AES 解密（兼容企业微信 AES 模式）
// ---------------------------------------------------------------------------
function decryptEostr(encryptedStr: string, aesKey: string): string {
  const { createDecipheriv, createHash } = require('crypto');
  const encrypted = Buffer.from(encryptedStr, 'base64');
  const key = Buffer.from(aesKey + '=', 'utf-8');
  
  // PKCS7 padding removal
  const decipher = createDecipheriv('aes-256-cbc', key.slice(0, 32), key.slice(32, 48));
  let decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  
  const pad = decrypted[decrypted.length - 1];
  decrypted = decrypted.slice(20, decrypted.length - pad);
  
  return decrypted.toString('utf-8');
}
