import Database from 'better-sqlite3';
import * as fs from 'fs';
import path from 'path';

const DB_PATH = path.join(process.cwd(), 'data', 'interview.db');

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!_db) {
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    _db = new Database(DB_PATH);
    _db.pragma('journal_mode = WAL');
    _db.pragma('foreign_keys = ON');
    initSchema(_db);
  }
  return _db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      resume_text TEXT NOT NULL DEFAULT '',
      target_position TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    );

    CREATE TABLE IF NOT EXISTS results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT UNIQUE NOT NULL,
      evaluation TEXT NOT NULL DEFAULT '',
      resume_advice TEXT NOT NULL DEFAULT '',
      skill_summary TEXT NOT NULL DEFAULT '',
      completed_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    );

    CREATE TABLE IF NOT EXISTS market_trends (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      keyword TEXT NOT NULL,
      job_count INTEGER NOT NULL DEFAULT 0,
      avg_salary_min REAL NOT NULL DEFAULT 0,
      avg_salary_max REAL NOT NULL DEFAULT 0,
      top_skills TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS job_postings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source TEXT NOT NULL,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      city TEXT NOT NULL,
      salary_min INTEGER NOT NULL DEFAULT 0,
      salary_max INTEGER NOT NULL DEFAULT 0,
      experience TEXT NOT NULL DEFAULT '',
      education TEXT NOT NULL DEFAULT '',
      skills TEXT NOT NULL DEFAULT '[]',
      collected_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

// ──────────────────────────────────────────────────────────────
// 数据类型
// ──────────────────────────────────────────────────────────────

export interface JobPosting {
  id: number;
  source: string;
  title: string;
  company: string;
  city: string;
  salary_min: number;
  salary_max: number;
  experience: string;
  education: string;
  skills: string[];
  collected_at: string;
}

export interface MarketTrend {
  date: string;
  keyword: string;
  job_count: number;
  avg_salary_min: number;
  avg_salary_max: number;
  top_skills: string[];
}

export interface MarketSummary {
  keywords: string[];
  total_postings: number;
  avg_salary_range: { min: number; max: number };
  top_cities: { city: string; count: number }[];
  top_skills: { skill: string; count: number }[];
  trend_30d: { date: string; job_count: number }[];
}

interface MarketTrendRow {
  date: string;
  keyword: string;
  job_count: number;
  avg_salary_min: number;
  avg_salary_max: number;
  top_skills: string;
}

// ──────────────────────────────────────────────────────────────
// 薪资解析工具
// ──────────────────────────────────────────────────────────────

export function parseSalary(salary: string): { min: number; max: number } {
  // 支持格式: "15-25K", "15k-25k", "15000-25000元/月", "面议", "15K以上"
  const text = salary.toLowerCase().replace(/元\/月|元\/天/g, '').trim();
  if (text === '面议' || !text) return { min: 0, max: 0 };

  // 提取数字
  const nums = text.match(/\d+/g);
  if (!nums || nums.length === 0) return { min: 0, max: 0 };

  const num1 = parseInt(nums[0]);
  const num2 = nums[1] ? parseInt(nums[1]) : num1;

  // 判断单位
  let min = num1, max = num2;
  if (text.includes('k')) {
    min = num1 * 1000;
    max = num2 * 1000;
  } else if (num1 < 1000) {
    // 没单位但数字小，默认K
    min = num1 * 1000;
    max = max < 1000 ? num2 * 1000 : max;
  }

  return { min: Math.min(min, max), max: Math.max(min, max) };
}

// ──────────────────────────────────────────────────────────────
// Mock 数据生成（先用 Mock 跑通流程）
// ──────────────────────────────────────────────────────────────

const MOCK_CITIES = ['北京', '上海', '深圳', '杭州', '广州', '成都', '南京', '武汉', '西安', '苏州'];
const MOCK_SKILLS = [
  'Python', 'Java', 'Go', 'JavaScript', 'TypeScript', 'Rust', 'C++',
  'React', 'Vue', 'Angular', 'Node.js', 'Spring Boot', 'Django', 'FastAPI',
  'MySQL', 'Redis', 'MongoDB', 'PostgreSQL', 'Kafka', 'RabbitMQ',
  'Docker', 'Kubernetes', 'AWS', 'GCP', 'Vue3', 'TensorFlow', 'PyTorch',
  'Linux', 'Nginx', 'Git', '微服务', '分布式', '数据库', '缓存', '消息队列'
];

function randomPick<T>(arr: T[], n: number): T[] {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateMockData(days = 30, postsPerDay = 10): void {
  const db = getDb();

  // 生成历史趋势数据
  const keywords = ['Python', 'Java', '前端', 'Go', '算法', '测试', '运维', '数据分析'];
  const today = new Date();

  for (let d = days; d >= 0; d--) {
    const date = new Date(today);
    date.setDate(date.getDate() - d);
    const dateStr = date.toISOString().split('T')[0];

    for (const keyword of keywords) {
      const jobCount = randomInt(50, 200) + (days - d) * 2; // 逐步增长
      const salaries = Array.from({ length: randomInt(5, 15) }, () => {
        const base = randomInt(10, 40);
        return { min: base * 1000, max: (base + randomInt(5, 20)) * 1000 };
      });
      const avgMin = Math.round(salaries.reduce((s, v) => s + v.min, 0) / salaries.length);
      const avgMax = Math.round(salaries.reduce((s, v) => s + v.max, 0) / salaries.length);

      db.prepare(`
        INSERT OR IGNORE INTO market_trends (date, keyword, job_count, avg_salary_min, avg_salary_max, top_skills)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        dateStr,
        keyword,
        jobCount,
        avgMin,
        avgMax,
        JSON.stringify(randomPick(MOCK_SKILLS, randomInt(3, 8)))
      );
    }
  }

  // 生成原始岗位数据
  const companies = ['字节跳动', '阿里巴巴', '腾讯', '美团', '京东', '百度', '拼多多', '网易', '快手', '滴滴',
    '小米', '华为', 'OPPO', 'vivo', '蚂蚁集团', '携程', '哔哩哔哩', '小红书', '得物', '米哈游'];
  const titles = ['后端开发工程师', '前端工程师', '全栈工程师', '算法工程师', '测试工程师',
    '运维工程师', '数据分析师', 'Java开发', 'Python开发', 'Go开发', 'C++开发', 'iOS开发', 'Android开发'];

  for (let i = 0; i < postsPerDay * days; i++) {
    const salary = `${randomInt(10, 40)}-${randomInt(20, 60)}K`;
    const { min, max } = parseSalary(salary);
    const collectedAt = new Date(today.getTime() - randomInt(0, days * 24 * 60) * 60000).toISOString();

    db.prepare(`
      INSERT INTO job_postings (source, title, company, city, salary_min, salary_max, experience, education, skills, collected_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      Math.random() > 0.5 ? 'lagou' : 'boss',
      randomPick(titles, 1)[0],
      randomPick(companies, 1)[0],
      randomPick(MOCK_CITIES, 1)[0],
      min,
      max,
      randomPick(['1-3年', '3-5年', '5-10年', '经验不限', '应届生'], 1)[0],
      randomPick(['本科', '硕士', '大专', '学历不限'], 1)[0],
      JSON.stringify(randomPick(MOCK_SKILLS, randomInt(3, 8))),
      collectedAt
    );
  }
}

// ──────────────────────────────────────────────────────────────
// 查询接口
// ──────────────────────────────────────────────────────────────

export function getMarketTrends(keyword: string, days = 30): MarketTrend[] {
  const db = getDb();
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const rows = db.prepare(`
    SELECT date, keyword, job_count, avg_salary_min, avg_salary_max, top_skills
    FROM market_trends
    WHERE keyword = ? AND date >= ?
    ORDER BY date ASC
  `).all(keyword, since) as MarketTrendRow[];

  return rows.map(r => ({
    ...r,
    top_skills: JSON.parse(r.top_skills || '[]'),
  }));
}

export function getMarketSummary(): MarketSummary {
  const db = getDb();

  // 城市分布
  const cityRows = db.prepare(`
    SELECT city, COUNT(*) as cnt FROM job_postings GROUP BY city ORDER BY cnt DESC LIMIT 10
  `).all() as { city: string; cnt: number }[];

  // 技能分布
  const skillRows = db.prepare(`SELECT skills FROM job_postings`).all() as { skills: string }[];
  const skillCount: Record<string, number> = {};
  for (const row of skillRows) {
    const skills = JSON.parse(row.skills || '[]') as string[];
    for (const s of skills) {
      skillCount[s] = (skillCount[s] || 0) + 1;
    }
  }
  const topSkills = Object.entries(skillCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([skill, count]) => ({ skill, count }));

  // 薪资均值
  const salaryRows = db.prepare(`
    SELECT AVG(salary_min) as avg_min, AVG(salary_max) as avg_max FROM job_postings WHERE salary_min > 0
  `).get() as { avg_min: number; avg_max: number };

  // 近30天趋势
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const trendRows = db.prepare(`
    SELECT date, SUM(job_count) as total FROM market_trends WHERE date >= ? GROUP BY date ORDER BY date ASC
  `).all(since) as { date: string; total: number }[];

  // 所有关键词
  const keywordRows = db.prepare(`SELECT DISTINCT keyword FROM market_trends`).all() as { keyword: string }[];

  return {
    keywords: keywordRows.map(r => r.keyword),
    total_postings: (cityRows.reduce((s, r) => s + r.cnt, 0)),
    avg_salary_range: {
      min: Math.round(salaryRows.avg_min || 0),
      max: Math.round(salaryRows.avg_max || 0),
    },
    top_cities: cityRows.map(r => ({ city: r.city, count: r.cnt })),
    top_skills: topSkills,
    trend_30d: trendRows.map(r => ({ date: r.date, job_count: r.total })),
  };
}
