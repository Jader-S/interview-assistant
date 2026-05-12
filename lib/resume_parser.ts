// 简历解析器 - 从纯文本简历中提取结构化信息

export interface ParsedResume {
  name?: string;
  email?: string;
  phone?: string;
  education?: string;
  yearsExperience?: number;
  skills: string[];
  skillCategories: Record<string, string[]>;
  projects: string[];
  highlights: string[];
  weaknesses: string[];
}

// ──────────────────────────────────────────────────────────────
// 技能库
// ──────────────────────────────────────────────────────────────

const SKILL_KEYWORDS: Record<string, string[]> = {
  语言: [
    'Python', 'Java', 'JavaScript', 'TypeScript', 'Go', 'Rust', 'C++', 'C#',
    'PHP', 'Ruby', 'Swift', 'Kotlin', 'Scala', 'R', 'MATLAB', 'Shell', 'Bash',
    'Lua', 'Perl', 'Objective-C', 'Groovy', 'COBOL', 'Fortran', 'Pascal',
  ],
  前端: [
    'React', 'Vue', 'Angular', 'Svelte', 'Next.js', 'Nuxt.js', 'Remix',
    'Tailwind CSS', 'Bootstrap', 'Ant Design', 'Element UI', 'ECharts',
    'HTML', 'CSS', 'SCSS', 'Sass', 'LESS', 'Webpack', 'Vite', 'Rollup',
    'jQuery', 'Zustand', 'Pinia', 'Redux', 'MobX', 'GraphQL', 'Axios',
  ],
  后端: [
    'Node.js', 'Express', 'Koa', 'Egg.js', 'NestJS', 'FastAPI', 'Django',
    'Flask', 'Spring Boot', 'Spring Cloud', 'Spring', 'MyBatis', 'Hibernate',
    'Gin', 'Echo', 'Beego', 'Fiber', 'Rails', 'Laravel', 'Phalcon',
  ],
  数据库: [
    'MySQL', 'PostgreSQL', 'Redis', 'MongoDB', 'Elasticsearch', 'Oracle',
    'SQLite', 'SQL Server', 'MariaDB', 'HBase', 'Cassandra', 'DynamoDB',
    'Neo4j', 'InfluxDB', 'TimescaleDB', 'ClickHouse',
  ],
  工具与DevOps: [
    'Docker', 'Kubernetes', 'Jenkins', 'GitLab CI', 'GitHub Actions', 'Travis CI',
    'Nginx', 'Apache', 'Linux', 'Unix', 'Ansible', 'Terraform', 'Prometheus',
    'Grafana', 'ELK', 'Splunk', 'Datadog', 'AWS', 'GCP', 'Azure', '阿里云',
    '腾讯云', '华为云', 'VMware', 'OpenStack',
  ],
  数据与AI: [
    'TensorFlow', 'PyTorch', 'Keras', 'Scikit-learn', 'Pandas', 'NumPy',
    'Spark', 'Hadoop', 'Flink', 'Kafka', 'RabbitMQ', 'Airflow',
    'NLP', 'CV', '推荐系统', '机器学习', '深度学习', '强化学习',
    'LangChain', 'LLM', 'RAG', '向量数据库', 'Pinecone', 'Milvus',
  ],
};

const ALL_SKILLS = Object.values(SKILL_KEYWORDS).flat();

// ──────────────────────────────────────────────────────────────
// 解析函数
// ──────────────────────────────────────────────────────────────

export function parseResume(text: string): ParsedResume {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const lowerText = text.toLowerCase();

  // 姓名: 第一行或"姓名:"后面
  let name = extractField(text, [/^([^\s\d]{2,4})(?:[，,]|老师|先生|女士)/, /姓名[：:]\s*(.+)/, /^([^\s\d]{2,4})$/]);

  // 联系方式
  const email = extractOne(text, /[\w.-]+@[\w.-]+\.\w+/);
  const phone = extractOne(text, /1[3-9]\d{9}/);

  // 学历
  const education = extractEducation(text);

  // 工作年限
  const yearsExperience = extractYears(text);

  // 技能提取
  const skills = extractSkills(text);

  // 按分类归类
  const skillCategories: Record<string, string[]> = {};
  for (const [cat, kws] of Object.entries(SKILL_KEYWORDS)) {
    const found = kws.filter(s => skills.includes(s));
    if (found.length > 0) skillCategories[cat] = found;
  }

  // 项目提取
  const projects = extractProjects(text);

  // 亮点提取
  const highlights = extractHighlights(text);

  // 弱点检测
  const weaknesses = detectWeaknesses(text, { skills, projects, highlights, email, phone });

  return {
    name,
    email,
    phone,
    education,
    yearsExperience,
    skills,
    skillCategories,
    projects,
    highlights,
    weaknesses,
  };
}

function extractField(text: string, patterns: RegExp[]): string | undefined {
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return m[1].trim();
  }
  return undefined;
}

function extractOne(text: string, pattern: RegExp): string | undefined {
  const m = text.match(pattern);
  return m ? m[0] : undefined;
}

function extractEducation(text: string): string | undefined {
  const patterns = [
    /([清华|北大|复旦|上交|浙大|中科大|哈工大|北航|北邮|同济|华中科技|武汉大学][^\n]{0,20})/,
    /(硕士|研究生|博士|本科|大专|专科|高中|中专)/,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return m[1] || m[2];
  }
  return undefined;
}

function extractYears(text: string): number | undefined {
  const patterns = [
    /工作[年限]?\s*[：:]\s*(\d+)\s*年/,
    /(\d+)\s*年[以上]?.*经验/,
    /经验\s*[年限]?\s*[：:]\s*(\d+)\s*年/,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return parseInt(m[1]);
  }
  return undefined;
}

function extractSkills(text: string): string[] {
  const found: string[] = [];
  for (const skill of ALL_SKILLS) {
    // 单词边界匹配
    const pattern = new RegExp(`\\b${skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
    if (pattern.test(text)) {
      found.push(skill);
    }
  }
  return [...new Set(found)]; // 去重
}

function extractProjects(text: string): string[] {
  const projects: string[] = [];
  const lines = text.split('\n');

  let inProject = false;
  let current = '';

  const projectHeaders = ['项目经验', '项目描述', '项目经历', '项目'];

  for (const line of lines) {
    const trimmed = line.trim();
    const isHeader = projectHeaders.some(h => trimmed.startsWith(h) || trimmed === h);

    if (isHeader) {
      if (current) projects.push(current);
      current = '';
      inProject = true;
    } else if (inProject) {
      if (/^[一二三四五六七八九十]+、/.test(trimmed) || /^\d+[.、]/.test(trimmed)) {
        if (current) projects.push(current);
        current = trimmed;
      } else if (trimmed.length > 10) {
        current += ' ' + trimmed;
      } else if (!trimmed) {
        if (current) projects.push(current);
        current = '';
        inProject = false;
      }
    }
  }
  if (current) projects.push(current);

  return projects.slice(0, 5); // 最多5个
}

function extractHighlights(text: string): string[] {
  const highlights: string[] = [];

  // 含数字/百分比的量化描述
  const quantPatterns = [
    /[\d.]+[×x倍%]/g,
    /提升[了\s]?[\d]+[%℃℃]?/g,
    /降低[了\s]?[\d]+[%℃]?/g,
    /[\d]+[%℃]?\s?(提升|下降|增长|减少|优化)/g,
    /[\d.]+[万亿万][元人]?/g,
    /日[活峰|月][均]?[活峰值PVUV][达]?[\d]+[万]?/g,
  ];

  for (const p of quantPatterns) {
    const matches = text.match(p);
    if (matches) {
      for (const m of matches) {
        if (m.length > 3) highlights.push(m);
      }
    }
  }

  // 含技术亮点的描述
  const techHighlightPatterns = [
    /(?:重构|优化|设计|实现|搭建|部署|构建)[^\n]{5,30}/g,
    /(?:提升|改进|改善)[^\n]{5,20}/g,
  ];

  for (const p of techHighlightPatterns) {
    const matches = text.match(p);
    if (matches) {
      for (const m of matches) {
        if (m.length > 5 && !highlights.includes(m)) {
          highlights.push(m);
        }
      }
    }
  }

  return [...new Set(highlights)].slice(0, 8);
}

function detectWeaknesses(
  text: string,
  { skills, projects, highlights, email, phone }: Pick<ParsedResume, 'skills' | 'projects' | 'highlights' | 'email' | 'phone'>
): string[] {
  const weaknesses: string[] = [];

  if (!email) weaknesses.push('缺少邮箱联系方式');
  if (!phone) weaknesses.push('缺少手机号码');
  if (projects.length === 0) weaknesses.push('缺少项目经验描述');
  if (projects.length > 0 && !text.match(/\d+[×x倍%]/g) && !text.match(/\d+[万亿万][元人]?/g)) {
    weaknesses.push('项目描述缺少量化指标（建议补充：提升X%、处理X条/天等）');
  }
  if (skills.length < 3) weaknesses.push('技能关键词偏少（建议补充更多技术栈）');
  if (!text.match(/Git|Docker|Linux/gi)) weaknesses.push('缺少工程化能力展示（建议补充Git/Docker/Linux）');
  if (!text.match(/(?:http|https|www\.|github|blog|cnblogs)/gi)) {
    weaknesses.push('缺少技术博客或GitHub链接');
  }

  return weaknesses;
}
