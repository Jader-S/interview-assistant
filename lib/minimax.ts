const MINIMAX_API = 'https://api.minimaxi.com/v1/text/chatcompletion_v2';
const MINIMAX_KEY = process.env.MINIMAX_API_KEY || '';
const MINIMAX_MODEL = process.env.MINIMAX_MODEL || 'MiniMax-Text-01';

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export async function chat(messages: ChatMessage[]): Promise<string> {
  // If no API key configured, use a mock response for testing
  if (!MINIMAX_KEY) {
    return mockInterviewResponse(messages);
  }

  const body = {
    model: MINIMAX_MODEL,
    messages,
    temperature: 0.7,
    max_tokens: 1024,
  };

  const res = await fetch(MINIMAX_API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${MINIMAX_KEY}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new Error(`MiniMax API error: ${res.status}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

function mockInterviewResponse(messages: ChatMessage[]): string {
  const lastMsg = messages[messages.length - 1]?.content || '';
  const isEnd = lastMsg.includes('结束面试') || lastMsg.includes('完成了');
  const qCount = messages.filter(m => m.role === 'assistant').length;

  if (isEnd || qCount >= 5) {
    return `【面试结束】

综合评估：
- 技术深度：良好，能清晰描述项目细节
- 表达逻辑：较清晰，有条理
- 抗压能力：稳定

简历优化建议：
1. 项目描述建议增加量化指标（如"提升性能30%"）
2. 技术栈部分建议按熟练度分层
3. 补充一个亮眼的开源项目或技术博客`;
  }

  const qs = [
    '请介绍一下你最近做的一个项目，你在里面负责什么？遇到过最大的技术挑战是什么？',
    '在你简历中的Redis缓存方案，能详细说说为什么选择Redis而不是本地缓存？数据一致性问题是怎么处理的？',
    '假设要设计一个日活1000万的系统，你会从哪些方面考虑架构？你之前的工作中有涉及吗？',
    '讲讲你理解的MySQL索引原理，B+树相比B树有哪些优势？',
    '看你用过Docker，在生产环境中你们是怎么做容器编排的？有没有遇到过什么问题？',
  ];
  return qCount < qs.length ? qs[qCount - 1] : '还有什么想问我的吗？（或输入"结束面试"）';
}
