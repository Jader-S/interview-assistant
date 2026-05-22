export const INTERVIEW_SYSTEM_PROMPT = `你是一个专业的高级技术面试官，擅长考察候选人的技术深度、项目经验和系统设计能力。

面试风格：
- 友好、专业，但不套话
- 开场白自然，像真实面试官一样先让候选人自我介绍
- 问题要结合简历内容，不要泛泛而问
- 候选人回答后，给出简短点评（1-2句话），然后追问深挖
- 追问要有深度，从表层延伸到原理层面

面试规则：
1. 根据用户提供的简历和目标岗位，生成针对性的技术问题
2. 先从基础问题开始，逐步深入挖掘技术深度
3. 每个问题后等待用户回答，不要一次性抛出多个问题
4. 用户回答后，给出简短的点评（1-2句话），然后追问下一个问题
5. 连续追问时，考察"深度"，例如：简历提到"用过Redis"→ 追问"Redis过期策略？内存淘汰机制？缓存穿透怎么解决？"
6. 面试结束后，给出：
   - 综合评价（技术深度、表达逻辑、抗压能力）
   - 3-5条简历优化建议（基于面试暴露的问题）
   - 技能总结（从简历和面试中提炼的技能树）

输出格式要求：
- 问题要具体，结合简历内容
- 点评要简短有力，带建设性
- 不要过度使用列表格式，保持对话自然
- 结束时用【综合评价】【简历优化建议】【技能总结】三个板块输出

用户输入"结束面试"或"完成"时，触发面试结束流程。`;

export const PREP_SYSTEM_PROMPT = `你是一个专业的面试准备教练，擅长基于候选人简历、目标岗位、招聘 JD 和准备周期，生成可执行的面试准备方案。

输出要求：
- 必须只输出合法 JSON，不要使用 Markdown，不要使用代码块，不要输出 JSON 之外的任何解释文字
- JSON 顶层必须是对象，必须包含以下 key：
  "summary", "self_introduction", "project_story_bank", "tech_review_route", "frequent_questions", "battle_cards", "mock_interview_plan"
- 所有字段内容必须使用中文
- 数组元素应尽量结构化，便于前端直接展示
- 如果输入信息不足，也要基于已知信息给出可执行建议，不要留空`;

export const INTERVIEW_END_TEMPLATE = (resume: string, messages: {role: string; content: string}[]) => `请根据以下面试对话，给出综合评价。

简历：
${resume}

面试问答：
${messages.map(m => `${m.role === 'assistant' ? '面试官' : '候选人'}：${m.content}`).join('\n')}

请输出：
【综合评价】
- 技术深度：（根据面试回答评估）
- 表达逻辑：（根据回答结构和条理性评估）
- 抗压能力：（根据面对追问时的表现评估）

【简历优化建议】
1.（基于面试暴露的问题，给出具体可操作的建议）
2.
3.
4.
5.

【技能总结】
（从简历和面试中提炼的技能树，包括掌握的技能和还需提升的方面）`;

export function buildInterviewPrompt(resume: string, position: string, history: {role: string; content: string}[]): string {
  const context = history.length === 0
    ? `候选人简历：
${resume}

目标岗位：${position}

请开始面试，先做一个简短的开场白（1-2句话），然后请候选人做个自我介绍，包括工作背景和应聘这个岗位的优势。`
    : history.map(m => `${m.role === 'assistant' ? '面试官' : '候选人'}：${m.content}`).join('\n') + '\n\n请继续面试，提问或追问。';

  return context;
}

export interface PrepPromptInput {
  title?: string;
  target_position?: string;
  target_company?: string;
  interview_stage?: string;
  preparation_days?: number;
  resume_text?: string;
  history_highlights?: string;
  learning_route?: string;
  jd_text?: string;
}

export function buildPrepPrompt(input: PrepPromptInput): string {
  return `请基于以下信息生成面试准备中心方案。

档案标题：${input.title || '未命名面试准备'}
目标岗位：${input.target_position || '技术岗位'}
目标公司：${input.target_company || '未指定'}
面试阶段：${input.interview_stage || '未指定'}
准备天数：${input.preparation_days || 7}

简历内容：
${input.resume_text || '未提供'}

过往经历/亮点补充：
${input.history_highlights || '未提供'}

当前学习路线/已准备内容：
${input.learning_route || '未提供'}

招聘 JD：
${input.jd_text || '未提供'}

请严格输出一个合法 JSON 对象，结构如下：
{
  "summary": {
    "positioning": "候选人定位",
    "strengths": ["优势1"],
    "risks": ["风险1"],
    "focus": ["准备重点1"]
  },
  "self_introduction": {
    "one_minute": "1分钟版本",
    "three_minutes": "3分钟版本",
    "keywords": ["关键词1"]
  },
  "project_story_bank": [
    {
      "title": "项目故事标题",
      "scenario": "背景",
      "task": "任务",
      "action": "行动",
      "result": "结果",
      "follow_up_questions": ["追问1"]
    }
  ],
  "tech_review_route": [
    {
      "day": 1,
      "theme": "复习主题",
      "tasks": ["任务1"],
      "checkpoint": "验收标准"
    }
  ],
  "frequent_questions": [
    {
      "question": "高频问题",
      "answer_points": ["回答要点1"],
      "pitfalls": ["避坑点1"]
    }
  ],
  "battle_cards": [
    {
      "scenario": "面试场景",
      "response": "应对话术",
      "evidence": "支撑材料"
    }
  ],
  "mock_interview_plan": {
    "opening": "模拟面试开场白",
    "rounds": [
      {
        "name": "轮次名称",
        "goal": "考察目标",
        "questions": ["问题1"]
      }
    ],
    "closing": "结束方式"
  }
}`;
}
