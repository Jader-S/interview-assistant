'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';

interface Message { role: string; content: string; created_at: string; }
interface Result { evaluation: string; resume_advice: string; skill_summary: string; }
interface Session { id: string; resume_text: string; target_position: string; created_at: string; }

export default function ReportPage() {
  const params = useParams();
  const id = params?.id as string;

  const [session, setSession] = useState<Session | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'qa' | 'advice'>('overview');

  useEffect(() => {
    if (!id) return;
    fetchReport();
  }, [id]);

  async function fetchReport() {
    try {
      const [infoRes, sessionRes] = await Promise.all([
        fetch(`/api/interview/${id}`).then(r => r.json()).catch(() => null),
        fetch(`/api/interview?id=${id}`).then(r => r.json()).catch(() => null),
      ]);
      if (infoRes) {
        setSession(infoRes.session);
        setMessages(infoRes.messages || []);
        setResult(infoRes.result || null);
      } else if (sessionRes?.session) {
        setSession(sessionRes.session);
        setMessages(sessionRes.messages || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  function getScore(label: string): number {
    const match = label.match(/(\d+)\s*分/);
    if (match) return parseInt(match[1]);
    const good = (label.match(/好/g) || []).length;
    return Math.min(100, 50 + good * 15);
  }

  if (loading) {
    return <div className="flex justify-center items-center h-64 text-gray-400">加载中...</div>;
  }

  if (!session) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <p className="text-gray-400">报告不存在</p>
        <Link href="/history" className="text-blue-600 hover:underline text-sm">返回面试记录 →</Link>
      </div>
    );
  }

  const evalLines = (result?.evaluation || '暂无评价').split('\n').filter(Boolean);

  return (
    <main className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-4">
        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <Link href="/history" className="text-gray-400 hover:text-gray-600 transition-colors">← 记录</Link>
          <div className="flex-1">
            <h1 className="text-xl font-bold text-gray-800">📋 面试报告</h1>
            <p className="text-sm text-gray-400">{session.target_position} · {new Date(session.created_at).toLocaleDateString('zh-CN')}</p>
          </div>
          <div className="text-right">
            {result && <span className="text-3xl font-bold text-blue-600">{getScore(result.evaluation)}</span>}
            {result && <p className="text-xs text-gray-400">综合评分</p>}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-white rounded-xl p-1 shadow-sm border">
          {(['overview', 'qa', 'advice'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {tab === 'overview' ? '总览' : tab === 'qa' ? '问答' : '建议'}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && result && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl shadow-sm border p-6">
              <h2 className="font-bold text-gray-800 mb-3">📊 综合评价</h2>
              <div className="text-sm text-gray-700 space-y-1">
                {evalLines.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            </div>

            {result.skill_summary && (
              <div className="bg-white rounded-xl shadow-sm border p-6">
                <h2 className="font-bold text-gray-800 mb-3">🛠️ 技能总结</h2>
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{result.skill_summary}</p>
              </div>
            )}

            {session.resume_text && (
              <details className="bg-white rounded-xl shadow-sm border p-6">
                <summary className="font-bold text-gray-800 cursor-pointer">📄 查看简历</summary>
                <p className="text-sm text-gray-600 mt-3 whitespace-pre-wrap font-mono">{session.resume_text}</p>
              </details>
            )}
          </div>
        )}

        {activeTab === 'qa' && (
          <div className="bg-white rounded-xl shadow-sm border p-6 space-y-4">
            <h2 className="font-bold text-gray-800 mb-3">💬 问答记录</h2>
            {messages.filter(m => m.role === 'assistant' || m.role === 'user').length === 0 ? (
              <p className="text-gray-400 text-sm">暂无问答记录</p>
            ) : (
              messages.filter(m => m.role === 'assistant' || m.role === 'user').map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white rounded-tr-sm'
                      : 'bg-gray-100 text-gray-800 rounded-tl-sm'
                  }`}>
                    <p className="text-xs opacity-60 mb-1">{m.role === 'user' ? '你' : '面试官'}</p>
                    <p className="whitespace-pre-wrap">{m.content}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'advice' && result && (
          <div className="bg-white rounded-xl shadow-sm border p-6">
            <h2 className="font-bold text-gray-800 mb-3">💡 简历优化建议</h2>
            <p className="text-sm text-gray-700 whitespace-pre-wrap">{result.resume_advice}</p>
          </div>
        )}
      </div>
    </main>
  );
}
