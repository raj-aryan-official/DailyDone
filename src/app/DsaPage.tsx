import { CalendarPlus, ChevronDown, Code2, ExternalLink, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { Field, Input } from '../components/Field'
import { dsaTopics, problemStatusLabels, type CodingProblem, type ProblemStatus } from '../data'
import { cx } from '../lib/cx'
import { addDays, type ISODate } from '../lib/dates'
import { uid } from '../lib/format'
import { normalizeUrl } from '../lib/resources'
import type { Action, State } from '../lib/store'

const statuses = Object.keys(problemStatusLabels) as ProblemStatus[]
const difficulties = ['Easy', 'Medium', 'Hard'] as const
const statusTone: Record<ProblemStatus, string> = {
  todo: 'bg-[#f7f8fa] text-[#6b7280]',
  attempted: 'bg-[#fffbeb] text-[#b45309]',
  solved: 'bg-[#f0fdf4] text-[#15803d]',
  revise: 'bg-[#eef2ff] text-[#4338ca]',
}

export function DsaPage({ state, dispatch, notify, today }: { state: State; dispatch: (a: Action) => void; notify: (message: string, undo?: State) => void; today: ISODate }) {
  const { problems, prefs } = state
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'all' | ProblemStatus>('all')
  const [difficulty, setDifficulty] = useState('all')
  const [topic, setTopic] = useState('all')
  const [editing, setEditing] = useState<CodingProblem | null>(null)
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return problems
      .filter((p) => {
        if (status !== 'all' && p.status !== status) return false
        if (difficulty !== 'all' && p.difficulty !== difficulty) return false
        if (topic !== 'all' && p.topic !== topic) return false
        if (!q) return true
        return [p.title, p.platform, p.topic, p.approach, p.code, p.url].some((s) => s?.toLowerCase().includes(q))
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [problems, query, status, difficulty, topic])

  const solved = problems.filter((p) => p.status === 'solved' || p.status === 'revise').length
  const solvedToday = problems.filter((p) => p.solvedOn === today && (p.status === 'solved' || p.status === 'revise')).length
  const reviseList = problems.filter((p) => p.status === 'revise' || (p.revisionDate && p.revisionDate <= today && p.status !== 'solved'))
  const calendar = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13))
  const solvedByDay = new Map<string, number>()
  for (const p of problems) {
    if (p.solvedOn && (p.status === 'solved' || p.status === 'revise')) solvedByDay.set(p.solvedOn, (solvedByDay.get(p.solvedOn) ?? 0) + 1)
  }
  const allTopics = [...new Set([...dsaTopics, ...problems.map((p) => p.topic)])]

  const remove = (p: CodingProblem) => {
    const snapshot = state
    dispatch({ type: 'problem.remove', id: p.id })
    notify(`Deleted "${p.title}"`, snapshot)
  }

  const addToPlanner = (p: CodingProblem) => {
    const exists = state.items.some((i) => i.kind === 'session' && i.date === today && i.title === `Solve: ${p.title}` && !i.done)
    if (exists) {
      notify(`"${p.title}" is already in today's planner`)
      return
    }
    dispatch({
      type: 'add',
      items: [
        {
          id: uid(),
          kind: 'session',
          subject: 'dsa',
          title: `Solve: ${p.title}`,
          minutes: 30,
          date: today,
          order: 0,
          priority: p.difficulty === 'Hard' ? 'high' : 'medium',
          notes: [p.url ? `Problem: ${p.url}` : '', p.approach ? `Approach: ${p.approach}` : ''].filter(Boolean).join('\n') || undefined,
        },
      ],
    })
    notify(`Added "${p.title}" to today's planner`)
  }

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight">DSA Tracker</h1>
          <p className="mt-0.5 text-[13px] text-[#6b7280]">Log problems you solve, save your approach and schedule revisions. Manual tracking, no accounts needed.</p>
        </div>
        <button type="button" className="app-btn app-btn-primary" onClick={() => { setEditing(null); setOpen(true) }}>
          <Plus /> Add problem
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="app-card px-3.5 py-3">
          <p className="text-[11.5px] font-medium text-[#6b7280]">Today's coding target</p>
          <p className="mt-1 text-[18px] font-semibold tabular-nums">{solvedToday} / {prefs.dailyCodingTarget}</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#f1f2f4]">
            <div className="h-full rounded-full bg-[#111827]" style={{ width: `${Math.min(100, (solvedToday / Math.max(1, prefs.dailyCodingTarget)) * 100)}%` }} />
          </div>
        </div>
        <div className="app-card px-3.5 py-3">
          <p className="text-[11.5px] font-medium text-[#6b7280]">Total solved</p>
          <p className="mt-1 text-[18px] font-semibold tabular-nums">{solved}</p>
          <p className="text-[11px] text-[#6b7280]">{problems.length} tracked</p>
        </div>
        <div className="app-card px-3.5 py-3">
          <p className="text-[11.5px] font-medium text-[#6b7280]">Needs revision</p>
          <p className="mt-1 text-[18px] font-semibold tabular-nums">{reviseList.length}</p>
          <p className="text-[11px] text-[#6b7280]">Marked Revise or due</p>
        </div>
        <div className="app-card px-3.5 py-3">
          <p className="text-[11.5px] font-medium text-[#6b7280]">Activity · last 14 days</p>
          <div className="mt-2 grid grid-cols-14 gap-1" role="img" aria-label={`Solved problems on ${solvedByDay.size} of the last 14 days`}>
            {calendar.map((d) => (
              <span key={d} title={`${d}: ${solvedByDay.get(d) ?? 0} solved`} className={cx('aspect-square rounded-[3px]', solvedByDay.has(d) ? 'bg-[#111827]' : 'bg-[#f1f2f4]', d === today && 'ring-1 ring-[#111827]/30 ring-offset-1')} />
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[170px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-[#9ca3af]" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search problems, topics, notes…" className="app-input h-9 pl-8" />
            </div>
            <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="app-input h-9 w-auto" aria-label="Status">
              <option value="all">All statuses</option>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {problemStatusLabels[s]}
                </option>
              ))}
            </select>
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="app-input h-9 w-auto" aria-label="Difficulty">
              <option value="all">All levels</option>
              {difficulties.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            <select value={topic} onChange={(e) => setTopic(e.target.value)} className="app-input h-9 w-auto" aria-label="Topic">
              <option value="all">All topics</option>
              {allTopics.sort().map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>

          {filtered.length === 0 ? (
            <div className="app-card mt-4 flex flex-col items-center gap-2 px-6 py-12 text-center">
              <Code2 className="size-6 text-[#9ca3af]" />
              <p className="text-[14.5px] font-medium">{problems.length ? 'No problems match these filters' : 'No problems tracked yet'}</p>
              <p className="max-w-md text-[12.5px] text-[#6b7280]">Paste a LeetCode or GeeksforGeeks link and add it here. You can also send it straight to today's planner.</p>
              <button type="button" className="app-btn app-btn-primary mt-2" onClick={() => { setEditing(null); setOpen(true) }}>
                <Plus /> Add problem
              </button>
            </div>
          ) : (
            <ul className="app-card mt-4 divide-y divide-[#e5e7eb]">
              {filtered.map((p) => {
                const isOpen = expanded === p.id
                return (
                  <li key={p.id} className="min-w-0">
                    <div className="flex items-center gap-2 px-3.5 py-2.5">
                      <button type="button" onClick={() => setExpanded(isOpen ? null : p.id)} aria-expanded={isOpen} className="min-w-0 flex-1 text-left">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-[13.5px] font-medium">{p.title}</span>
                          <span className={cx('text-[11.5px] font-medium', p.difficulty === 'Easy' ? 'text-[#15803d]' : p.difficulty === 'Medium' ? 'text-[#b45309]' : 'text-[#b91c1c]')}>{p.difficulty}</span>
                        </div>
                        <p className="mt-0.5 truncate text-[11.5px] text-[#6b7280]">
                          {p.platform} · {p.topic}
                          {p.revisionDate ? ` · revise ${p.revisionDate}` : ''}
                          {p.solvedOn ? ` · solved ${p.solvedOn}` : ''}
                        </p>
                      </button>
                      <span className={cx('app-chip', statusTone[p.status])}>{problemStatusLabels[p.status]}</span>
                      <button type="button" className="rounded-md p-1.5 text-[#6b7280] hover:bg-[#f7f8fa] hover:text-[#111827]" title="Add to today's planner" aria-label={`Add ${p.title} to today's planner`} onClick={() => addToPlanner(p)}>
                        <CalendarPlus className="size-4" />
                      </button>
                      <button type="button" className="rounded-md p-1.5 text-[#6b7280] hover:bg-[#f7f8fa] hover:text-[#111827]" aria-label={`Edit ${p.title}`} onClick={() => { setEditing(p); setOpen(true) }}>
                        <Pencil className="size-4" />
                      </button>
                      <button type="button" className="rounded-md p-1.5 text-[#6b7280] hover:bg-[#fef2f2] hover:text-[#b91c1c]" aria-label={`Delete ${p.title}`} onClick={() => remove(p)}>
                        <Trash2 className="size-4" />
                      </button>
                      <button type="button" onClick={() => setExpanded(isOpen ? null : p.id)} aria-label={isOpen ? 'Collapse' : 'Expand'} className="rounded-md p-1 text-[#6b7280]">
                        <ChevronDown className={cx('size-4 transition-transform', isOpen && 'rotate-180')} />
                      </button>
                    </div>
                    {isOpen && (
                      <div className="space-y-3 border-t border-[#e5e7eb] bg-[#fafbfc] px-3.5 py-3 text-[13px]">
                        <div className="flex flex-wrap gap-2">
                          {p.url && (
                            <a href={p.url} target="_blank" rel="noopener noreferrer" className="app-btn app-btn-secondary h-8">
                              <ExternalLink /> Open problem
                            </a>
                          )}
                          <button type="button" className="app-btn app-btn-secondary h-8" onClick={() => addToPlanner(p)}>
                            <CalendarPlus /> Add to today's planner
                          </button>
                          <button
                            type="button"
                            className="app-btn app-btn-secondary h-8"
                            onClick={() => {
                              const next: ProblemStatus = p.status === 'solved' ? 'revise' : 'solved'
                              dispatch({ type: 'problem.save', problem: { ...p, status: next, solvedOn: next === 'solved' ? (p.solvedOn ?? today) : p.solvedOn } })
                              notify(`${p.title} marked ${problemStatusLabels[next].toLowerCase()}`)
                            }}
                          >
                            Mark {p.status === 'solved' ? 'for revision' : 'solved'}
                          </button>
                        </div>
                        {p.approach && (
                          <div>
                            <p className="text-[11.5px] font-medium text-[#6b7280] uppercase">Approach notes</p>
                            <p className="mt-0.5 whitespace-pre-wrap">{p.approach}</p>
                          </div>
                        )}
                        {(p.timeComplexity || p.spaceComplexity) && (
                          <p className="text-[12.5px] text-[#374151]">
                            {p.timeComplexity ? `Time: ${p.timeComplexity}` : ''}
                            {p.timeComplexity && p.spaceComplexity ? ' · ' : ''}
                            {p.spaceComplexity ? `Space: ${p.spaceComplexity}` : ''}
                          </p>
                        )}
                        {p.code && (
                          <div>
                            <p className="text-[11.5px] font-medium text-[#6b7280] uppercase">Solution{p.language ? ` · ${p.language}` : ''}</p>
                            <pre className="mt-1 max-h-72 overflow-auto rounded-lg border border-[#e5e7eb] bg-white p-3 font-mono text-[12px]">{p.code}</pre>
                          </div>
                        )}
                        <div>
                          <p className="mb-1 text-[11.5px] font-medium text-[#6b7280] uppercase">Revision</p>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { label: 'Tomorrow', days: 1 },
                              { label: 'After 3 days', days: 3 },
                              { label: 'After 7 days', days: 7 },
                            ].map((o) => (
                              <button
                                key={o.days}
                                type="button"
                                className="app-btn app-btn-secondary h-7 px-2 text-[12px]"
                                onClick={() => {
                                  dispatch({ type: 'problem.save', problem: { ...p, revisionDate: addDays(today, o.days) } })
                                  notify(`Revision set for ${p.title}`)
                                }}
                              >
                                {o.label}
                              </button>
                            ))}
                            <input type="date" value={p.revisionDate ?? ''} onChange={(e) => dispatch({ type: 'problem.save', problem: { ...p, revisionDate: e.target.value || undefined } })} className="app-input h-7 w-auto py-0 text-[12px]" aria-label="Custom revision date" />
                            {p.revisionDate && (
                              <button type="button" className="text-[12px] text-[#6b7280] hover:text-[#111827]" onClick={() => dispatch({ type: 'problem.save', problem: { ...p, revisionDate: undefined } })}>
                                Clear ({p.revisionDate})
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <aside className="min-w-0 space-y-4">
          <section className="app-card p-4">
            <h2 className="text-[13px] font-semibold">Problems to revise</h2>
            {reviseList.length === 0 ? (
              <p className="mt-2 text-[12.5px] text-[#6b7280]">No problems need revision right now.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {reviseList.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 text-[12.5px]">
                    {p.url ? (
                      <a href={p.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate hover:underline">
                        {p.title}
                      </a>
                    ) : (
                      <button type="button" className="min-w-0 flex-1 truncate text-left hover:underline" onClick={() => setExpanded(p.id)}>
                        {p.title}
                      </button>
                    )}
                    <button
                      type="button"
                      className="text-[11.5px] text-[#6b7280] hover:text-[#111827]"
                      title="Mark solved and clear from revision"
                      onClick={() => dispatch({ type: 'problem.save', problem: { ...p, status: 'solved', revisionDate: addDays(today, 7) } })}
                    >
                      Done
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="app-card p-4">
            <h2 className="text-[13px] font-semibold">Activity history</h2>
            {solvedByDay.size === 0 ? (
              <p className="mt-2 text-[12.5px] text-[#6b7280]">Solved problems appear here by date.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {[...solvedByDay.entries()]
                  .sort((a, b) => b[0].localeCompare(a[0]))
                  .slice(0, 8)
                  .map(([d, n]) => (
                    <li key={d} className="flex items-center justify-between text-[12.5px]">
                      <span className="text-[#6b7280]">{d}</span>
                      <span className="tabular-nums">
                        {n} {n === 1 ? 'problem' : 'problems'}
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      {open && (
        <ProblemDialog
          problem={editing}
          today={today}
          allTopics={allTopics}
          onClose={() => { setOpen(false); setEditing(null) }}
          onSave={(p) => {
            dispatch({ type: 'problem.save', problem: p })
            notify(editing ? `Saved "${p.title}"` : `Added "${p.title}"`)
            setOpen(false)
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}

function ProblemDialog({ problem, today, allTopics, onClose, onSave }: { problem: CodingProblem | null; today: ISODate; allTopics: string[]; onClose: () => void; onSave: (p: CodingProblem) => void }) {
  const [title, setTitle] = useState(problem?.title ?? '')
  const [url, setUrl] = useState(problem?.url ?? '')
  const [platform, setPlatform] = useState(problem?.platform ?? 'LeetCode')
  const [difficulty, setDifficulty] = useState<CodingProblem['difficulty']>(problem?.difficulty ?? 'Medium')
  const [topic, setTopic] = useState(problem?.topic ?? 'Arrays')
  const [status, setStatus] = useState<ProblemStatus>(problem?.status ?? 'todo')
  const [approach, setApproach] = useState(problem?.approach ?? '')
  const [code, setCode] = useState(problem?.code ?? '')
  const [language, setLanguage] = useState(problem?.language ?? '')
  const [timeComplexity, setTimeComplexity] = useState(problem?.timeComplexity ?? '')
  const [spaceComplexity, setSpaceComplexity] = useState(problem?.spaceComplexity ?? '')
  const [revisionDate, setRevisionDate] = useState(problem?.revisionDate ?? '')
  const [error, setError] = useState('')

  const save = () => {
    if (!title.trim()) {
      setError('Add a problem name.')
      return
    }
    let finalUrl: string | undefined
    if (url.trim()) {
      const n = normalizeUrl(url)
      if (!n) {
        setError('Enter a valid problem URL or leave it empty.')
        return
      }
      finalUrl = n
    }
    const solvedStatus = status === 'solved' || status === 'revise'
    onSave({
      id: problem?.id ?? uid(),
      title: title.trim(),
      url: finalUrl,
      platform: platform.trim() || 'Other',
      difficulty,
      topic: topic.trim() || 'Arrays',
      status,
      attempts: problem?.attempts ?? 1,
      language: language.trim() || undefined,
      code: code.trim() || undefined,
      approach: approach.trim() || undefined,
      timeComplexity: timeComplexity.trim() || undefined,
      spaceComplexity: spaceComplexity.trim() || undefined,
      solvedOn: solvedStatus ? (problem?.solvedOn ?? today) : problem?.solvedOn,
      revisionDate: revisionDate || undefined,
      createdAt: problem?.createdAt ?? new Date().toISOString(),
    })
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={problem ? 'Edit problem' : 'Add coding problem'}
      width={560}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} className="ml-auto">
            Cancel
          </Button>
          <Button onClick={save}>{problem ? 'Save' : 'Add problem'}</Button>
        </>
      }
    >
      <div className="space-y-3.5 pb-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Problem name">
            <Input data-autofocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Two Sum" />
          </Field>
          <Field label="Problem link" hint="Optional">
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://leetcode.com/problems/two-sum" />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Platform">
            <Input value={platform} onChange={(e) => setPlatform(e.target.value)} placeholder="LeetCode" list="dsa-platforms" />
          </Field>
          <Field label="Difficulty">
            <select className="app-input h-10" value={difficulty} onChange={(e) => setDifficulty(e.target.value as CodingProblem['difficulty'])}>
              {difficulties.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </Field>
          <Field label="Topic">
            <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Arrays" list="dsa-topics" />
          </Field>
        </div>
        <datalist id="dsa-platforms">
          {['LeetCode', 'GeeksforGeeks', 'Codeforces', 'CodeChef', 'HackerRank', 'AtCoder', 'Other'].map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        <datalist id="dsa-topics">
          {allTopics.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
        <div>
          <span className="app-label">Status</span>
          <div className="flex flex-wrap gap-1.5">
            {statuses.map((s) => (
              <button key={s} type="button" onClick={() => setStatus(s)} aria-pressed={status === s} className={cx('app-btn h-8 border text-[12.5px]', status === s ? 'border-[#111827] bg-[#111827] text-white' : 'border-[#e5e7eb] bg-white text-[#374151] hover:bg-[#f7f8fa]')}>
                {problemStatusLabels[s]}
              </button>
            ))}
          </div>
        </div>
        <Field label="Approach notes" hint="Optional">
          <textarea className="app-input min-h-20" value={approach} onChange={(e) => setApproach(e.target.value)} placeholder="Key idea, pattern, edge cases…" />
        </Field>
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Time complexity" hint="Optional">
            <Input value={timeComplexity} onChange={(e) => setTimeComplexity(e.target.value)} placeholder="O(n)" />
          </Field>
          <Field label="Space complexity" hint="Optional">
            <Input value={spaceComplexity} onChange={(e) => setSpaceComplexity(e.target.value)} placeholder="O(1)" />
          </Field>
          <Field label="Language" hint="Optional">
            <Input value={language} onChange={(e) => setLanguage(e.target.value)} placeholder="C++" />
          </Field>
          <Field label="Revision date" hint="Optional">
            <Input type="date" value={revisionDate} onChange={(e) => setRevisionDate(e.target.value)} />
          </Field>
        </div>
        <div>
          <span className="mb-1.5 block text-[12.5px] font-medium text-[#6b7280]">Quick revision</span>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'Tomorrow', days: 1 },
              { label: 'After 3 days', days: 3 },
              { label: 'After 7 days', days: 7 },
            ].map((o) => (
              <button key={o.days} type="button" className="app-btn app-btn-secondary h-8 text-[12px]" onClick={() => setRevisionDate(addDays(today, o.days))}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <Field label="Solution code" hint="Optional">
          <textarea className="app-input min-h-28 font-mono text-[12.5px]" value={code} onChange={(e) => setCode(e.target.value)} placeholder="class Solution { ... }" />
        </Field>
        {error && <p className="text-[12px] text-[#b91c1c]">{error}</p>}
      </div>
    </Dialog>
  )
}

