'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

interface SessionResult {
  id: number;
  session_id: string;
  evaluation: string;
  resume_advice: string;
  skill_summary: string;
  completed_at: string;
}

interface Session {
  id: string;
  target_position: string;
  status: string;
  created_at: string;
  updated_at: string;
}

function getVerdictLabel(evalText: string): { label: string; color: string } {
  if (!evalText) return { label: '未完成', color: 'gray' };
  const text = evalText.toLowerCase();
  if (text.includes('优秀') || text.includes('很强') || text.includes('突出')) return { label: '优秀', color: 'green' };
  if (text.includes('良好') || text.includes('不错')) return { label: '良好', color: 'blue' };
  if (text.includes('一般') || text.includes('需提升')) return { label: '需提升', color: 'orange' };
  return { label: '一般', color: 'gray' };
}

function getScore(evalText: string): number {
  if (!evalText) return 0;
  const match = evalText.match(/(\d+)\s*分/);
  if (match) return parseInt(match[1]);
  const good = (evalText.match(/[很]?好/g) || []).length;
  const poor = (evalText.match(/一般|需提升|弱/g) || []).length;
  return Math.min(100, Math.max(0, 60 + good * 10 - poor * 15));
}

export default function HistoryPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [results, setResults] = useState<Record<string, SessionResult>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHistory();
  }, []);

  async function fetchHistory() {
    try {
      // 查询所有完成的会话（模拟，实际可加 ?all=1 参数）
      const res = await fetch('/api/interview?all=1');
      if (!res.ok) return;
      const data = await res.json();
      const completed = (data.sessions || []).filter((s: Session) => s.status === 'completed');
      setSessions(completed.reverse()); // 最新在前

      // 逐个加载结果
      const resMap: Record<string, SessionResult> = {};
      for (const s of completed) {
        const r = await fetch(`/api/interview/${s.id}`).then(r => r.json()).catch(() => null);
        if (r?.result) resMap[s.id] = r.result;
      }
      setResults(resMap);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function deleteSession(id: string) {
    if (!confirm('确定删除这条面试记录？')) return;
    // 简单实现：不做实际删除，只从列表移除
    setSessions(prev => prev.filter(s => s.id !== id));
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50">
        <TopNav />
        <div className="flex justify-center items-center h-64 text-gray-400">加载中...</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <TopNav />
      <div className="max-w-3xl mx-auto space-y-6 py-8 px-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">📝 面试记录</h1>
            <p className="text-gray-500 text-sm mt-1">历史面试表现与反馈</p>
          </div>
          <Link href="/" className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition-colors">
            新建面试
          </Link>
        </div>

        {sessions.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border p-12 text-center">
            <p className="text-gray-400 mb-4">还没有面试记录</p>
            <Link href="/" className="text-blue-600 hover:underline text-sm">开始第一次模拟面试 →</Link>
          </div>
        ) : (
          <div className="space-y-3">
            {sessions.map(s => {
              const result = results[s.id];
              const verdict = getVerdictLabel(result?.evaluation || '');
              const score = getScore(result?.evaluation || '');
              const date = new Date(s.created_at).toLocaleDateString('zh-CN');

              return (
                <div key={s.id} className="bg-white rounded-xl shadow-sm border p-4 hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-medium text-gray-800 truncate">{s.target_position}</h3>
                        <span className={`px-2 py-0.5 rounded-full text-xs text-white flex-shrink-0 ${
                          verdict.color === 'green' ? 'bg-green-500' :
                          verdict.color === 'blue' ? 'bg-blue-500' :
                          verdict.color === 'orange' ? 'bg-orange-500' : 'bg-gray-400'
                        }`}>
                          {verdict.label}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400">{date} · {result ? '已完成' : '未完成'}</p>
                      {result && (
                        <p className="text-sm text-gray-600 mt-2 line-clamp-2">
                          {result.evaluation?.split('\n')[0] || '暂无评价'}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      {score > 0 && (
                        <div className="text-2xl font-bold text-blue-600">{score}</div>
                      )}
                      <div className="flex gap-1">
                        <Link
                          href={`/report/${s.id}`}
                          className="px-3 py-1 bg-blue-50 text-blue-600 rounded-lg text-xs hover:bg-blue-100 transition-colors"
                        >
                          查看报告
                        </Link>
                        <button
                          onClick={() => deleteSession(s.id)}
                          className="px-3 py-1 bg-gray-50 text-gray-400 rounded-lg text-xs hover:bg-red-50 hover:text-red-500 transition-colors"
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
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
            <Link href="/history" className="px-3 py-1.5 rounded-lg text-sm font-medium bg-blue-50 text-blue-700">面试记录</Link>
            <Link href="/market" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">市场洞察</Link>
            <Link href="/resume" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">简历优化</Link>
          </div>
        </div>
      </div>
    </nav>
  );
}
