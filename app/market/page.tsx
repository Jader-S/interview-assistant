'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

interface MarketSummary {
  keywords: string[];
  total_postings: number;
  avg_salary_range: { min: number; max: number };
  top_cities: { city: string; count: number }[];
  top_skills: { skill: string; count: number }[];
  trend_30d: { date: string; job_count: number }[];
}

interface TrendPoint {
  date: string;
  job_count: number;
}

export default function MarketPage() {
  const [summary, setSummary] = useState<MarketSummary | null>(null);
  const [selectedKeyword, setSelectedKeyword] = useState('Python');
  const [trends, setTrends] = useState<TrendPoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSummary();
  }, []);

  useEffect(() => {
    fetchTrends(selectedKeyword);
  }, [selectedKeyword]);

  async function fetchSummary() {
    try {
      const res = await fetch('/api/market/summary');
      const data = await res.json();
      setSummary(data);
      if (data.keywords?.length > 0) setSelectedKeyword(data.keywords[0]);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function fetchTrends(keyword: string) {
    try {
      const res = await fetch(`/api/market?keyword=${encodeURIComponent(keyword)}&days=30`);
      const data = await res.json();
      setTrends(data.trends || []);
    } catch (e) {
      console.error(e);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50">
        <TopNav />
        <div className="flex justify-center items-center h-64 text-gray-400">加载中...</div>
      </main>
    );
  }

  if (!summary) {
    return (
      <main className="min-h-screen bg-gray-50">
        <TopNav />
        <div className="flex justify-center items-center h-64 text-gray-400">数据加载失败</div>
      </main>
    );
  }

  const maxJob = Math.max(...trends.map(t => t.job_count), 1);

  return (
    <main className="min-h-screen bg-gray-50">
      <TopNav />
      <div className="max-w-5xl mx-auto space-y-6 py-8 px-4">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-800">📊 市场洞察</h1>
          <p className="text-gray-500 text-sm mt-1">技术岗位需求趋势 · 薪资行情 · 技能热度</p>
        </div>

        {/* 概览卡片 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl shadow-sm border p-4 text-center">
            <p className="text-2xl font-bold text-blue-600">{summary.total_postings.toLocaleString()}</p>
            <p className="text-xs text-gray-400 mt-1">总岗位数</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border p-4 text-center">
            <p className="text-2xl font-bold text-green-600">
              {(summary.avg_salary_range.min / 1000).toFixed(0)}K-{(summary.avg_salary_range.max / 1000).toFixed(0)}K
            </p>
            <p className="text-xs text-gray-400 mt-1">平均薪资</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border p-4 text-center">
            <p className="text-2xl font-bold text-orange-600">{summary.top_cities[0]?.city || '-'}</p>
            <p className="text-xs text-gray-400 mt-1">最热门城市</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border p-4 text-center">
            <p className="text-2xl font-bold text-purple-600">{summary.top_skills[0]?.skill || '-'}</p>
            <p className="text-xs text-gray-400 mt-1">最热门技能</p>
          </div>
        </div>

        {/* 趋势图 */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-800">📈 岗位需求趋势</h2>
            <div className="flex gap-1 flex-wrap justify-end">
              {summary.keywords.map(k => (
                <button
                  key={k}
                  onClick={() => setSelectedKeyword(k)}
                  className={`px-3 py-1 rounded-full text-xs transition-colors ${
                    k === selectedKeyword
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
          <div className="h-40 flex items-end gap-1">
            {trends.map((t, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <div
                  className="w-full bg-blue-400 rounded-t transition-all hover:bg-blue-500"
                  style={{ height: `${Math.max((t.job_count / maxJob) * 100, 4)}%` }}
                  title={`${t.date}: ${t.job_count}个岗位`}
                />
                {i % 5 === 0 && (
                  <span className="text-xs text-gray-400 transform -rotate-45 origin-top-left">{t.date.slice(5)}</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 城市分布 */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="font-bold text-gray-800 mb-4">🏙️ 城市分布</h2>
          <div className="space-y-2">
            {summary.top_cities.map(({ city, count }) => (
              <div key={city} className="flex items-center gap-3">
                <span className="text-sm text-gray-600 w-8">{city}</span>
                <div className="flex-1 bg-gray-100 rounded-full h-2">
                  <div
                    className="bg-blue-500 rounded-full h-2"
                    style={{ width: `${(count / summary.total_postings) * 100}%` }}
                  />
                </div>
                <span className="text-xs text-gray-400 w-12 text-right">{count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 技能热度 */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="font-bold text-gray-800 mb-4">🔥 技能热度 TOP20</h2>
          <div className="flex flex-wrap gap-2">
            {summary.top_skills.map(({ skill, count }) => (
              <span
                key={skill}
                className="px-3 py-1 rounded-full text-sm border transition-colors hover:bg-blue-50 cursor-default"
                title={`出现${count}次`}
                style={{ borderColor: count > 50 ? '#3b82f6' : '#e5e7eb' }}
              >
                {skill}
                <span className={`ml-1 text-xs ${count > 50 ? 'text-blue-600' : 'text-gray-400'}`}>
                  {count}
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

function TopNav() {
  return (
    <nav className="bg-white border-b border-gray-100 sticky top-0 z-10">
      <div className="max-w-5xl mx-auto px-4">
        <div className="flex items-center gap-6 h-14">
          <span className="text-lg font-bold text-gray-800">🤖 AI 面试助手</span>
          <div className="flex gap-1 overflow-x-auto">
            <Link href="/" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">模拟面试</Link>
            <Link href="/prep" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">面试准备</Link>
            <Link href="/history" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">面试记录</Link>
            <Link href="/market" className="px-3 py-1.5 rounded-lg text-sm font-medium bg-blue-50 text-blue-700">市场洞察</Link>
            <Link href="/resume" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">简历优化</Link>
          </div>
        </div>
      </div>
    </nav>
  );
}
