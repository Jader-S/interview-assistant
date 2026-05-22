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
  if (messages.some(m => m.content.includes('面试准备中心方案') || m.content.includes('project_story_bank'))) {
    return JSON.stringify({
      summary: {
        positioning: '具备项目经验的技术候选人，适合围绕目标岗位强化业务理解、技术深度和表达结构。',
        strengths: ['已有简历素材可用于构建项目故事', '目标岗位明确，便于聚焦高频题'],
        risks: ['技术细节可能需要补充量化指标', '需要提前准备针对 JD 的匹配表达'],
        focus: ['项目 STAR 复盘', '核心技术原理复习', '自我介绍和追问演练'],
      },
      self_introduction: {
        one_minute: '你好，我主要围绕目标岗位相关技术栈和项目经验展开。过去的项目中，我负责需求拆解、核心模块开发和性能优化，接下来希望结合贵公司的业务场景继续提升工程交付能力。',
        three_minutes: '你好，我的经历主要集中在目标岗位相关方向。项目中我通常负责核心功能设计、接口实现、数据处理和线上问题定位，也积累了性能优化、稳定性建设和跨团队协作经验。针对这次面试，我重点准备了简历中的代表项目、岗位 JD 提到的技术栈，以及常见系统设计和工程实践问题。',
        keywords: ['项目闭环', '技术深度', '业务理解', '稳定性'],
      },
      project_story_bank: [
        {
          title: '代表项目深挖',
          scenario: '业务增长或系统复杂度提升，需要候选人承担核心模块。',
          task: '明确目标、拆解方案，并保证按期交付。',
          action: '梳理链路瓶颈，设计实现方案，补充监控和回滚预案。',
          result: '交付核心能力，并沉淀可复用经验。',
          follow_up_questions: ['为什么这样设计？', '遇到最大风险是什么？', '如果流量扩大十倍如何优化？'],
        },
      ],
      tech_review_route: [
        { day: 1, theme: '简历项目复盘', tasks: ['整理 STAR 故事', '补充量化结果'], checkpoint: '能在 3 分钟内讲清项目价值和个人贡献' },
        { day: 2, theme: '岗位核心技术', tasks: ['复习 JD 高频技术点', '准备原理与实践案例'], checkpoint: '每个技术点至少能回答 2 层追问' },
      ],
      frequent_questions: [
        { question: '请介绍一个你最有代表性的项目。', answer_points: ['业务背景', '个人职责', '关键难点', '量化结果'], pitfalls: ['只讲团队不讲个人贡献', '缺少数据结果'] },
        { question: '你为什么适合这个岗位？', answer_points: ['岗位要求匹配', '项目经验对应', '学习和协作能力'], pitfalls: ['泛泛表达兴趣', '没有结合 JD'] },
      ],
      battle_cards: [
        { scenario: '被追问技术细节', response: '先给结论，再拆成原理、方案、取舍和结果四部分回答。', evidence: '结合简历中的真实项目和数据。' },
        { scenario: '遇到不会的问题', response: '说明已知边界，给出推理路径，并补充后续学习方案。', evidence: '体现工程判断和学习能力。' },
      ],
      mock_interview_plan: {
        opening: '你好，我们先从自我介绍开始，请用 1-2 分钟介绍你的背景和这次应聘优势。',
        rounds: [
          { name: '项目深挖', goal: '验证真实贡献和问题解决能力', questions: ['挑一个项目讲讲你的贡献。', '这个方案有什么替代选择？'] },
          { name: '技术追问', goal: '验证原理深度和工程经验', questions: ['讲讲核心技术点的底层原理。', '线上故障你会如何排查？'] },
        ],
        closing: '最后总结优势和待提升点，并询问候选人是否有补充。',
      },
    });
  }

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
