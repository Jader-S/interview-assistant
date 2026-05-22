'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface SessionResult {
  evaluation: string;
  resume_advice: string;
  skill_summary: string;
}

interface InterviewSession {
  target_position?: string;
  status?: string;
}

interface InterviewMessageRow {
  role: string;
  content: string;
}

interface InterviewResponse {
  session?: InterviewSession;
  messages?: InterviewMessageRow[];
  result?: SessionResult | null;
  error?: string;
}

export default function HomePage() {
  const [step, setStep] = useState<'input' | 'interview' | 'result'>('input');
  const [resume, setResume] = useState('');
  const [position, setPosition] = useState('后端开发工程师');
  const [sessionId, setSessionId] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SessionResult | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('sessionId');
    if (!id) return;

    setSessionId(id);
    setLoading(true);
    void loadMessages(id)
      .catch(e => console.error(e))
      .finally(() => setLoading(false));
  }, []);

  async function startInterview() {
    if (!resume.trim()) return;
    setLoading(true);
    try {
      const res = await fetch('/api/interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume, position }),
      });
      const data = await res.json();
      if (data.id) {
        setSessionId(data.id);
        setStep('interview');
        await loadMessages(data.id);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function loadMessages(id: string) {
    const res = await fetch(`/api/interview?id=${id}`);
    const data = await res.json() as InterviewResponse;
    if (!res.ok) {
      throw new Error(data.error || '加载面试会话失败');
    }

    if (data.messages) {
      setMessages(data.messages.map(m => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.content,
      })));
    }
    if (data.session?.target_position) {
      setPosition(data.session.target_position);
    }

    setResult(data.result || null);
    setStep(data.result ? 'result' : 'interview');
  }

  async function sendMessage() {
    if (!input.trim() || loading) return;
    const text = input.trim();
    setInput('');
    setLoading(true);
    setMessages(prev => [...prev, { role: 'user', content: text }]);

    try {
      const res = await fetch('/api/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, content: text }),
      });
      const data = await res.json();
      if (data.reply) {
        setMessages(prev => [...prev, { role: 'assistant', content: data.reply }]);
      }
      if (data.sessionStatus === 'completed') {
        await loadMessages(sessionId);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <main className="min-h-screen bg-gray-50">
      {/* Nav */}
      <nav className="bg-white border-b border-gray-100 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4">
          <div className="flex items-center gap-6 h-14">
            <span className="text-lg font-bold text-gray-800">🤖 AI 面试助手</span>
            <div className="flex gap-1">
              <Link href="/" className="px-3 py-1.5 rounded-lg text-sm font-medium bg-blue-50 text-blue-700">模拟面试</Link>
              <Link href="/prep" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">面试准备</Link>
              <Link href="/history" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">面试记录</Link>
              <Link href="/market" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">市场洞察</Link>
              <Link href="/resume" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">简历优化</Link>
            </div>
          </div>
        </div>
      </nav>

      <div className="py-8 px-4">
        {step === 'input' && (
          <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-sm border p-6">
            <div className="text-center mb-6">
              <h1 className="text-2xl font-bold text-gray-800 mb-1">模拟面试</h1>
              <p className="text-gray-500 text-sm">技术方向 · 多轮追问 · 面试结束给出简历优化建议</p>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">目标岗位</label>
              <input
                value={position}
                onChange={e => setPosition(e.target.value)}
                placeholder="如：后端开发工程师 / 前端工程师"
                className="w-full border border-gray-200 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">简历内容</label>
              <textarea
                value={resume}
                onChange={e => setResume(e.target.value)}
                placeholder="粘贴简历内容（支持文本格式）..."
                rows={12}
                className="w-full border border-gray-200 rounded-lg px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
            </div>
            <button
              onClick={startInterview}
              disabled={!resume.trim() || loading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white font-medium py-2.5 rounded-lg transition-colors"
            >
              {loading ? '创建面试中...' : '开始模拟面试'}
            </button>
          </div>
        )}

        {step === 'interview' && (
          <div className="max-w-2xl mx-auto flex flex-col h-[calc(100vh-180px)]">
            <div className="flex items-center justify-between mb-4 bg-white rounded-xl shadow-sm border px-4 py-3">
              <div>
                <p className="text-sm font-medium text-gray-800">{position}</p>
                <p className="text-xs text-gray-400">面试进行中 · 输入&quot;结束面试&quot;完成</p>
              </div>
              <div className="flex gap-2">
                <span className="px-2 py-1 bg-blue-50 text-blue-600 text-xs rounded-full">
                  {messages.filter(m => m.role === 'user').length} 题已答
                </span>
                <Link href="/history" className="px-2 py-1 bg-gray-50 text-gray-400 text-xs rounded-full hover:bg-gray-100">
                  记录
                </Link>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto bg-white rounded-xl shadow-sm border p-4 space-y-4 mb-4">
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white rounded-tr-sm'
                      : 'bg-gray-100 text-gray-800 rounded-tl-sm'
                  }`}>
                    {m.content}
                  </div>
                </div>
              ))}
              {loading && messages[messages.length - 1]?.role === 'user' && (
                <div className="flex justify-start">
                  <div className="bg-gray-100 text-gray-500 rounded-xl rounded-tl-sm px-4 py-2.5 text-sm animate-pulse">
                    面试官思考中...
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            <div className="flex gap-2">
              <textarea
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="输入你的回答..."
                rows={1}
                className="flex-1 border border-gray-200 rounded-xl px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim() || loading}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white px-6 rounded-xl transition-colors text-sm font-medium"
              >
                发送
              </button>
            </div>
          </div>
        )}

        {step === 'result' && result && (
          <div className="max-w-2xl mx-auto space-y-4">
            <div className="bg-green-50 border border-green-200 rounded-xl p-4">
              <p className="text-green-700 font-medium text-sm mb-1">✅ 面试完成</p>
              <p className="text-green-600 text-xs">以下是根据面试表现的综合反馈</p>
            </div>

            <div className="bg-white rounded-xl shadow-sm border p-6">
              <h3 className="font-bold text-gray-800 mb-3">📋 综合评价</h3>
              <div className="text-sm text-gray-700 whitespace-pre-wrap">{result.evaluation}</div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border p-6">
              <h3 className="font-bold text-gray-800 mb-3">💡 简历优化建议</h3>
              <div className="text-sm text-gray-700 whitespace-pre-wrap">{result.resume_advice}</div>
            </div>

            {result.skill_summary && (
              <div className="bg-white rounded-xl shadow-sm border p-6">
                <h3 className="font-bold text-gray-800 mb-3">🛠️ 技能总结</h3>
                <div className="text-sm text-gray-700 whitespace-pre-wrap">{result.skill_summary}</div>
              </div>
            )}

            <div className="flex gap-2">
              <button
                onClick={() => { setStep('input'); setResume(''); setPosition('后端开发工程师'); setMessages([]); setResult(null); setSessionId(''); }}
                className="flex-1 border border-gray-200 text-gray-600 hover:bg-gray-50 py-2.5 rounded-xl transition-colors text-sm"
              >
                重新开始面试
              </button>
              <Link
                href="/history"
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-xl transition-colors text-sm text-center font-medium"
              >
                查看面试记录
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
