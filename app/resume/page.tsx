'use client';

import { useState } from 'react';
import Link from 'next/link';

interface ResumeParsed {
  name?: string;
  email?: string;
  phone?: string;
  yearsExperience?: number;
  skillCategories?: Record<string, string[]>;
  highlights?: string[];
  weaknesses?: string[];
}

interface ResumeAdviceSection {
  title: string;
  current?: string;
  suggestion: string;
}

interface ResumeResult {
  parsed?: ResumeParsed | null;
  advice?: {
    sections?: ResumeAdviceSection[];
  };
}

export default function ResumePage() {
  const [step, setStep] = useState<'input' | 'result'>('input');
  const [resumeText, setResumeText] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ResumeResult | null>(null);

  async function analyzeResume() {
    if (!resumeText.trim() || loading) return;
    setLoading(true);
    try {
      const res = await fetch('/api/resume/advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume_text: resumeText.trim(), target_role: targetRole.trim() }),
      });
      const data = await res.json();
      if (data) {
        setResult(data as ResumeResult);
        setStep('result');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <TopNav />
      <div className="max-w-4xl mx-auto space-y-6 py-8 px-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-800">📝 简历优化</h1>
          <p className="text-gray-500 text-sm mt-1">智能解析 · 结构化分析 · 针对性修改建议</p>
        </div>

        {step === 'input' && (
          <div className="bg-white rounded-xl shadow-sm border p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">目标岗位（选填）</label>
              <input
                value={targetRole}
                onChange={e => setTargetRole(e.target.value)}
                placeholder="如：后端开发工程师 · Java · 高级"
                className="w-full border border-gray-200 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">简历内容</label>
              <textarea
                value={resumeText}
                onChange={e => setResumeText(e.target.value)}
                placeholder="粘贴简历内容（支持文本格式）..."
                rows={14}
                className="w-full border border-gray-200 rounded-lg px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
            </div>
            <button
              onClick={analyzeResume}
              disabled={!resumeText.trim() || loading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white font-medium py-2.5 rounded-lg transition-colors"
            >
              {loading ? '分析中...' : '开始分析'}
            </button>
          </div>
        )}

        {step === 'result' && result && (
          <div className="space-y-4">
            {/* 简历结构解析 */}
            <div className="bg-white rounded-xl shadow-sm border p-6">
              <h2 className="font-bold text-gray-800 mb-4">🔍 简历结构解析</h2>
              {result.parsed ? (
                <div className="space-y-4">
                  {/* 基础信息 */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {result.parsed.name && (
                      <div className="bg-blue-50 rounded-lg p-3 text-center">
                        <p className="text-xs text-gray-400">姓名</p>
                        <p className="font-medium text-gray-800">{result.parsed.name}</p>
                      </div>
                    )}
                    {result.parsed.email && (
                      <div className="bg-blue-50 rounded-lg p-3 text-center">
                        <p className="text-xs text-gray-400">邮箱</p>
                        <p className="font-medium text-gray-800 text-sm truncate">{result.parsed.email}</p>
                      </div>
                    )}
                    {result.parsed.phone && (
                      <div className="bg-blue-50 rounded-lg p-3 text-center">
                        <p className="text-xs text-gray-400">手机</p>
                        <p className="font-medium text-gray-800">{result.parsed.phone}</p>
                      </div>
                    )}
                    {result.parsed.yearsExperience && (
                      <div className="bg-blue-50 rounded-lg p-3 text-center">
                        <p className="text-xs text-gray-400">工作年限</p>
                        <p className="font-medium text-gray-800">{result.parsed.yearsExperience}年</p>
                      </div>
                    )}
                  </div>

                  {/* 技能雷达 */}
                  {result.parsed.skillCategories && Object.keys(result.parsed.skillCategories).length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-gray-700 mb-2">技能分类</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {Object.entries(result.parsed.skillCategories).map(([cat, skills]) => (
                          <div key={cat} className="bg-gray-50 rounded-lg p-3">
                            <p className="text-xs font-medium text-gray-500 mb-1">{cat}</p>
                            <div className="flex flex-wrap gap-1">
                              {skills.map(s => (
                                <span key={s} className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded text-xs">
                                  {s}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 亮点 */}
                  {result.parsed.highlights && result.parsed.highlights.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-gray-700 mb-2">✨ 亮点提炼</h3>
                      <div className="space-y-1">
                        {result.parsed.highlights.map((h, i) => (
                          <p key={i} className="text-sm text-gray-600 bg-green-50 border-l-2 border-green-400 pl-3 py-1">
                            {h}
                          </p>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 弱点 */}
                  {result.parsed.weaknesses && result.parsed.weaknesses.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-gray-700 mb-2">⚠️ 待完善项</h3>
                      <div className="space-y-1">
                        {result.parsed.weaknesses.map((w, i) => (
                          <p key={i} className="text-sm text-gray-600 bg-orange-50 border-l-2 border-orange-400 pl-3 py-1">
                            {w}
                          </p>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-gray-400">未能解析出结构（{JSON.stringify(result.parsed)})</p>
              )}
            </div>

            {/* 修改建议 */}
            {result.advice?.sections && (
              <div className="bg-white rounded-xl shadow-sm border p-6">
                <h2 className="font-bold text-gray-800 mb-4">✏️ 修改建议</h2>
                <div className="space-y-4">
                  {result.advice.sections.map((section, i) => (
                    <div key={i} className="border border-gray-100 rounded-lg p-4">
                      <h3 className="font-medium text-gray-800 mb-2">{section.title}</h3>
                      {section.current && (
                        <div className="mb-2">
                          <p className="text-xs text-gray-400 mb-1">当前内容：</p>
                          <p className="text-sm text-gray-600 bg-gray-50 rounded p-2 font-mono">{section.current}</p>
                        </div>
                      )}
                      <div>
                        <p className="text-xs text-blue-600 mb-1">优化建议：</p>
                        <p className="text-sm text-gray-700">{section.suggestion}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={() => setStep('input')}
              className="w-full border border-gray-200 text-gray-600 hover:bg-gray-50 py-2.5 rounded-xl transition-colors text-sm"
            >
              继续分析其他简历
            </button>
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
            <Link href="/history" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">面试记录</Link>
            <Link href="/market" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">市场洞察</Link>
            <Link href="/resume" className="px-3 py-1.5 rounded-lg text-sm font-medium bg-blue-50 text-blue-700">简历优化</Link>
          </div>
        </div>
      </div>
    </nav>
  );
}
