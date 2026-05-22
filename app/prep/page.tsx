'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface PrepProfile {
  id: string;
  title: string;
  target_position: string;
  target_company: string;
  interview_stage: string;
  preparation_days: number;
  resume_text: string;
  history_highlights: string;
  learning_route: string;
  jd_text: string;
  status: string;
  error_message?: string;
  created_at: string;
  latest_output_status?: string;
}

interface PrepOutput {
  id: string;
  status: string;
  content_json: string;
  raw_text: string;
  error_message: string;
}

type PrepForm = Pick<
  PrepProfile,
  | 'title'
  | 'target_position'
  | 'target_company'
  | 'interview_stage'
  | 'preparation_days'
  | 'resume_text'
  | 'history_highlights'
  | 'learning_route'
  | 'jd_text'
>;

const emptyForm: PrepForm = {
  title: '',
  target_position: '',
  target_company: '',
  interview_stage: '',
  preparation_days: 7,
  resume_text: '',
  history_highlights: '',
  learning_route: '',
  jd_text: '',
};

const tabs = [
  ['summary', '总览'],
  ['self_introduction', '自我介绍'],
  ['project_story_bank', '项目故事库'],
  ['tech_review_route', '技术复习路线'],
  ['frequent_questions', '高频问题'],
  ['battle_cards', '应战卡片'],
  ['mock_interview_plan', '模拟面试计划'],
] as const;

const inputClass = 'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';
const textareaClass = 'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500';

export default function PrepPage() {
  const [profiles, setProfiles] = useState<PrepProfile[]>([]);
  const [activeId, setActiveId] = useState('');
  const [form, setForm] = useState<PrepForm>(emptyForm);
  const [output, setOutput] = useState<PrepOutput | null>(null);
  const [content, setContent] = useState<Record<string, unknown> | null>(null);
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number][0]>('summary');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchProfiles();
  }, []);

  async function fetchProfiles() {
    try {
      const res = await fetch('/api/prep');
      const data = await res.json();
      setProfiles(data.profiles || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function selectProfile(id: string) {
    setError('');
    const res = await fetch(`/api/prep/${id}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || '加载档案失败');
      return;
    }

    const profile = data.profile as PrepProfile;
    setActiveId(profile.id);
    setForm(profileToForm(profile));
    setOutput(data.latestOutput || null);
    setContent(parseContent(data.latestOutput));
    setActiveTab('summary');
  }

  async function saveProfile(): Promise<string | null> {
    setError('');
    setSaving(true);
    try {
      const res = await fetch(activeId ? `/api/prep/${activeId}` : '/api/prep', {
        method: activeId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || '保存失败');
        return null;
      }

      const profile = data.profile as PrepProfile;
      setActiveId(profile.id);
      setForm(profileToForm(profile));
      await fetchProfiles();
      return profile.id;
    } catch (e) {
      const message = e instanceof Error ? e.message : '保存失败';
      setError(message);
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function generatePrep() {
    const id = activeId || await saveProfile();
    if (!id || generating) return;

    setError('');
    setGenerating(true);
    try {
      const res = await fetch(`/api/prep/${id}/generate`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setOutput(data.output || null);
        setContent(null);
        setError(data.error || '生成失败');
      } else {
        setOutput(data.output);
        setContent(data.content);
        setActiveTab('summary');
      }
      await fetchProfiles();
    } catch (e) {
      const message = e instanceof Error ? e.message : '生成失败';
      setError(message);
    } finally {
      setGenerating(false);
    }
  }

  async function startInterview() {
    const id = activeId || await saveProfile();
    if (!id || starting) return;

    setStarting(true);
    setError('');
    try {
      const res = await fetch(`/api/prep/${id}/interview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ outputId: output?.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || '创建模拟面试失败');
        return;
      }
      window.location.href = `/?sessionId=${encodeURIComponent(data.sessionId)}`;
    } catch (e) {
      const message = e instanceof Error ? e.message : '创建模拟面试失败';
      setError(message);
    } finally {
      setStarting(false);
    }
  }

  function updateForm<K extends keyof PrepForm>(key: K, value: PrepForm[K]) {
    setForm(prev => ({ ...prev, [key]: value }));
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-100 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex items-center gap-6 h-14">
            <span className="text-lg font-bold text-gray-800">AI 面试助手</span>
            <div className="flex gap-1 overflow-x-auto">
              <Link href="/" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">模拟面试</Link>
              <Link href="/prep" className="px-3 py-1.5 rounded-lg text-sm font-medium bg-blue-50 text-blue-700">面试准备</Link>
              <Link href="/history" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">面试记录</Link>
              <Link href="/market" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">市场洞察</Link>
              <Link href="/resume" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">简历优化</Link>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-5">
          <aside className="bg-white border rounded-xl shadow-sm p-4 h-fit">
            <div className="flex items-center justify-between mb-3">
              <h1 className="text-lg font-bold text-gray-800">面试准备</h1>
              <button
                onClick={() => {
                  setActiveId('');
                  setForm(emptyForm);
                  setOutput(null);
                  setContent(null);
                  setError('');
                }}
                className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs hover:bg-blue-700"
              >
                新建
              </button>
            </div>

            {loading ? (
              <p className="text-sm text-gray-400 py-6 text-center">加载中...</p>
            ) : profiles.length === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">暂无准备档案</p>
            ) : (
              <div className="space-y-2">
                {profiles.map(profile => (
                  <button
                    key={profile.id}
                    onClick={() => selectProfile(profile.id)}
                    className={`w-full text-left border rounded-lg p-3 transition-colors ${
                      activeId === profile.id ? 'border-blue-300 bg-blue-50' : 'border-gray-100 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-sm text-gray-800 truncate">{profile.title || '未命名准备档案'}</p>
                      <span className="text-[11px] text-gray-400 flex-shrink-0">{statusLabel(profile.status)}</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1 truncate">{profile.target_position || '未填写岗位'}</p>
                    <p className="text-[11px] text-gray-400 mt-1">{new Date(profile.created_at).toLocaleDateString('zh-CN')}</p>
                  </button>
                ))}
              </div>
            )}
          </aside>

          <section className="space-y-5">
            <div className="bg-white border rounded-xl shadow-sm p-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="标题">
                  <input value={form.title} onChange={e => updateForm('title', e.target.value)} className={inputClass} placeholder="如：阿里后端一面准备" />
                </Field>
                <Field label="目标岗位">
                  <input value={form.target_position} onChange={e => updateForm('target_position', e.target.value)} className={inputClass} placeholder="如：后端开发工程师" />
                </Field>
                <Field label="目标公司">
                  <input value={form.target_company} onChange={e => updateForm('target_company', e.target.value)} className={inputClass} placeholder="如：字节跳动" />
                </Field>
                <Field label="面试阶段">
                  <input value={form.interview_stage} onChange={e => updateForm('interview_stage', e.target.value)} className={inputClass} placeholder="如：一面 / 终面 / HR 面" />
                </Field>
                <Field label="准备天数">
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={form.preparation_days}
                    onChange={e => updateForm('preparation_days', Number(e.target.value))}
                    className={inputClass}
                  />
                </Field>
                <Field label="当前学习路线">
                  <input value={form.learning_route} onChange={e => updateForm('learning_route', e.target.value)} className={inputClass} placeholder="如：Redis、MySQL、项目复盘" />
                </Field>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
                <Field label="简历内容">
                  <textarea value={form.resume_text} onChange={e => updateForm('resume_text', e.target.value)} rows={9} className={`${textareaClass} font-mono`} placeholder="粘贴简历内容..." />
                </Field>
                <Field label="经历亮点补充">
                  <textarea value={form.history_highlights} onChange={e => updateForm('history_highlights', e.target.value)} rows={9} className={textareaClass} placeholder="补充简历没有写清楚的项目亮点、数据、难点..." />
                </Field>
                <Field label="招聘 JD">
                  <textarea value={form.jd_text} onChange={e => updateForm('jd_text', e.target.value)} rows={9} className={`${textareaClass} font-mono`} placeholder="粘贴岗位 JD..." />
                </Field>
              </div>

              {error && <p className="mt-4 text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</p>}

              <div className="flex flex-col sm:flex-row gap-3 mt-5">
                <button
                  onClick={() => saveProfile()}
                  disabled={saving || generating}
                  className="px-5 py-2.5 border border-gray-200 text-gray-700 rounded-lg text-sm hover:bg-gray-50 disabled:bg-gray-100 disabled:text-gray-400"
                >
                  {saving ? '保存中...' : '保存档案'}
                </button>
                <button
                  onClick={generatePrep}
                  disabled={saving || generating}
                  className="px-5 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:bg-gray-300"
                >
                  {generating ? '生成中...' : '生成准备方案'}
                </button>
                <button
                  onClick={startInterview}
                  disabled={starting}
                  className="px-5 py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-black disabled:bg-gray-300"
                >
                  {starting ? '创建中...' : '一键开始模拟面试'}
                </button>
              </div>
            </div>

            <div className="bg-white border rounded-xl shadow-sm">
              <div className="border-b border-gray-100 px-4 pt-4">
                <div className="flex gap-1 overflow-x-auto">
                  {tabs.map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => setActiveTab(key)}
                      className={`px-3 py-2 text-sm whitespace-nowrap border-b-2 ${
                        activeTab === key
                          ? 'border-blue-600 text-blue-700 font-medium'
                          : 'border-transparent text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="p-5 min-h-64">
                {generating ? (
                  <p className="text-sm text-gray-400">正在生成准备方案...</p>
                ) : output?.status === 'failed' ? (
                  <div className="space-y-3">
                    <p className="text-sm text-red-600">生成失败：{output.error_message || '模型输出解析失败'}</p>
                    {output.raw_text && <pre className="text-xs bg-gray-50 border rounded-lg p-3 whitespace-pre-wrap text-gray-600">{output.raw_text}</pre>}
                  </div>
                ) : content ? (
                  <ResultView value={content[activeTab]} />
                ) : (
                  <p className="text-sm text-gray-400">保存档案后点击“生成准备方案”，这里会展示结构化结果。</p>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-gray-700 mb-1">{label}</span>
      {children}
    </label>
  );
}

function ResultView({ value }: { value: unknown }) {
  if (value == null) return <p className="text-sm text-gray-400">暂无内容</p>;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return <p className="text-sm text-gray-700 whitespace-pre-wrap leading-6">{String(value)}</p>;
  }
  if (Array.isArray(value)) {
    return (
      <div className="space-y-3">
        {value.map((item, index) => (
          <div key={index} className="border border-gray-100 rounded-lg p-4">
            <ResultView value={item} />
          </div>
        ))}
      </div>
    );
  }
  if (typeof value === 'object') {
    return (
      <div className="space-y-3">
        {Object.entries(value).map(([key, item]) => (
          <div key={key}>
            <h3 className="text-sm font-semibold text-gray-800 mb-1">{labelize(key)}</h3>
            <ResultView value={item} />
          </div>
        ))}
      </div>
    );
  }
  return null;
}

function profileToForm(profile: PrepProfile): PrepForm {
  return {
    title: profile.title || '',
    target_position: profile.target_position || '',
    target_company: profile.target_company || '',
    interview_stage: profile.interview_stage || '',
    preparation_days: profile.preparation_days || 7,
    resume_text: profile.resume_text || '',
    history_highlights: profile.history_highlights || '',
    learning_route: profile.learning_route || '',
    jd_text: profile.jd_text || '',
  };
}

function parseContent(output?: PrepOutput | null): Record<string, unknown> | null {
  if (!output?.content_json || output.status !== 'completed') return null;
  try {
    const value = JSON.parse(output.content_json);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

function statusLabel(status: string): string {
  if (status === 'generated') return '已生成';
  if (status === 'failed') return '失败';
  if (status === 'pending') return '生成中';
  return '草稿';
}

function labelize(key: string): string {
  const map: Record<string, string> = {
    positioning: '定位',
    strengths: '优势',
    risks: '风险',
    focus: '重点',
    one_minute: '1分钟版本',
    three_minutes: '3分钟版本',
    keywords: '关键词',
    title: '标题',
    scenario: '场景',
    task: '任务',
    action: '行动',
    result: '结果',
    follow_up_questions: '追问',
    day: '天数',
    theme: '主题',
    tasks: '任务',
    checkpoint: '验收',
    question: '问题',
    answer_points: '回答要点',
    pitfalls: '避坑点',
    response: '应对',
    evidence: '支撑材料',
    opening: '开场',
    rounds: '轮次',
    name: '名称',
    goal: '目标',
    questions: '问题',
    closing: '结束',
  };
  return map[key] || key;
}
