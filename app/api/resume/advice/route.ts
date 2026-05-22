import { NextRequest, NextResponse } from 'next/server';
import { chat } from '@/lib/minimax';
import { parseResume } from '@/lib/resume_parser';

interface AdviceResponse {
  sections?: Array<{
    title: string;
    current: string;
    suggestion: string;
  }>;
}

const ADVICE_PROMPT = `你是一个专业的简历优化顾问。请根据以下简历和目标岗位，给出具体的修改建议。

简历：
{resume}

目标岗位：
{position}

请以JSON格式返回修改建议，返回格式如下（只需返回JSON，不要有其他内容）：
{{
  "sections": [
    {{
      "title": "个人信息",
      "current": "当前内容",
      "suggestion": "具体修改建议"
    }},
    {{
      "title": "项目经验",
      "current": "当前内容",
      "suggestion": "具体修改建议"
    }},
    {{
      "title": "技能清单",
      "current": "当前内容",
      "suggestion": "具体修改建议"
    }}
  ]
}}`;

export async function POST(req: NextRequest) {
  try {
    const { resume_text, target_role } = await req.json();
    if (!resume_text?.trim()) {
      return NextResponse.json({ error: '简历内容不能为空' }, { status: 400 });
    }

    // 先本地解析
    const parsed = parseResume(resume_text.trim());

    // 用 LLM 生成具体建议
    const prompt = ADVICE_PROMPT
      .replace('{resume}', resume_text.trim())
      .replace('{position}', target_role || '技术岗');

    const advice = await chat([
      { role: 'user', content: prompt },
    ]);

    // 解析 LLM 返回的 JSON
    let adviceJson: AdviceResponse | null = null;
    try {
      const jsonMatch = advice.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        adviceJson = JSON.parse(jsonMatch[0]);
      }
    } catch {
      // 解析失败，用纯文本返回
    }

    return NextResponse.json({
      parsed,
      advice: adviceJson || { sections: [{ title: '简历建议', current: '', suggestion: advice }] },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : '生成简历建议失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
