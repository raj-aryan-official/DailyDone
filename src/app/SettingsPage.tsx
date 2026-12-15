import { Download, Plus, Upload, User } from 'lucide-react'
import { useRef, useState } from 'react'

import { breakOptions, dailyLimitOptions, defaultPrefs, defaultSettings, focusOptions, type Subject } from '../data'
import { todayISO } from '../lib/dates'
import { formatDuration, uid } from '../lib/format'
import type { Action, State } from '../lib/store'

const categoryColors = ['#2563eb', '#7c3aed', '#111827', '#f97316', '#0891b2', '#16a34a', '#e11d74', '#6b7280']

export function SettingsPage({
  state,
  dispatch,
  notify,
}: {
  state: State
  dispatch: (a: Action) => void
  notify: (message: string, undo?: State) => void
}) {
  const { prefs, settings, subjects, items } = state
  const fileRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(prefs.name)
  const [dailyCodingTarget, setDailyCodingTarget] = useState(prefs.dailyCodingTarget)
  const [dailyStudyTarget, setDailyStudyTarget] = useState(prefs.dailyStudyTarget)
  const [newCategory, setNewCategory] = useState('')

  const saveProfile = () => {
    dispatch({ type: 'prefs', patch: { name: name.trim(), dailyCodingTarget: Math.max(0, dailyCodingTarget), dailyStudyTarget: Math.max(0, dailyStudyTarget) } })
    notify('Settings saved')
  }

  const addCategory = () => {
    const label = newCategory.trim()
    if (!label) return
    if (subjects.some((s) => s.name.toLowerCase() === label.toLowerCase())) {
      notify('A category with this name already exists')
      return
    }
    const subject: Subject = { id: `c-${uid()}`, name: label, color: categoryColors[subjects.length % categoryColors.length]!, icon: 'book' }
    dispatch({ type: 'subject.save', subject })
    setNewCategory('')
    notify(`Added category "${label}"`)
  }

  const exportJson = () => {
    const payload = { app: 'DailyDone', version: 2, exportedAt: new Date().toISOString(), state }
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `dailydone-backup-${todayISO()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 3000)
    notify('Backup downloaded (JSON)')
  }

  const exportCsv = () => {
    const rows = [['type', 'title', 'category', 'date', 'start', 'end', 'minutes', 'priority', 'done', 'revision_date']]
    for (const i of items) rows.push([i.kind, i.title, i.subject, i.date, i.startTime ?? '', i.endTime ?? '', String(i.minutes), i.priority ?? '', i.done ? 'yes' : 'no', i.revisionDate ?? ''])
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `dailydone-tasks-${todayISO()}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 3000)
    notify('Tasks exported as CSV')
  }

  const importJson = async (file: File | undefined) => {
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text()) as { state?: Partial<State> } & Partial<State>
      const incoming = parsed.state ?? parsed
      if (!Array.isArray(incoming.items) || !Array.isArray(incoming.subjects)) {
        notify('Import failed: this file is not a DailyDone backup')
        return
      }
      const snapshot = state
      const known = new Set(incoming.subjects.map((s) => s.id))
      const mergedSubjects = [...incoming.subjects, ...subjects.filter((s) => !known.has(s.id))]
      const next: State = {
        ...state,
        items: incoming.items,
        subjects: mergedSubjects,
        log: Array.isArray(incoming.log) ? incoming.log : [],
        settings: { ...defaultSettings, ...incoming.settings },
        resources: Array.isArray(incoming.resources) ? incoming.resources : [],
        problems: Array.isArray(incoming.problems) ? incoming.problems : [],
        projects: Array.isArray(incoming.projects) ? incoming.projects : [],
        notes: Array.isArray(incoming.notes) ? incoming.notes : [],
        journal: Array.isArray(incoming.journal) ? incoming.journal : [],
        prefs: { ...defaultPrefs, ...incoming.prefs, quickLinks: Array.isArray(incoming.prefs?.quickLinks) ? incoming.prefs!.quickLinks : [] },
      }
      dispatch({ type: 'replace', state: next })
      notify('Backup restored', snapshot)
    } catch {
      notify('Import failed: the file is not valid JSON')
    }
  }

  const clearAll = () => {
    if (!confirm('Delete all tasks, resources, coding problems and projects on this device? This cannot be undone.')) return
    const snapshot = state
    dispatch({ type: 'replace', state: { ...state, items: [], log: [], resources: [], problems: [], projects: [], notes: [], journal: [], prefs: { ...defaultPrefs, name: prefs.name } } })
    notify('All planner data cleared', snapshot)
  }

  return (
    <div className="mx-auto w-full max-w-[760px] px-4 py-6 sm:px-6">
      <h1 className="text-[22px] font-semibold tracking-tight">Settings</h1>
      <p className="mt-0.5 text-[13px] text-[#6b7280]">Profile, goals, categories and your data. Everything stays in this browser.</p>

      <section className="app-card mt-4 p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-[14px] font-semibold">
          <User className="size-4" /> Profile and goals
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="app-label">Your name</span>
            <input className="app-input h-10" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aarav" />
          </label>
          <label className="block">
            <span className="app-label">Daily coding target</span>
            <input type="number" min={0} max={30} className="app-input h-10" value={dailyCodingTarget} onChange={(e) => setDailyCodingTarget(Number(e.target.value))} />
          </label>
          <label className="block">
            <span className="app-label">Daily study target (minutes)</span>
            <input type="number" min={0} max={840} step={15} className="app-input h-10" value={dailyStudyTarget} onChange={(e) => setDailyStudyTarget(Number(e.target.value))} />
          </label>
        </div>
        <button type="button" className="app-btn app-btn-primary mt-4" onClick={saveProfile}>
          Save
        </button>
      </section>

      <section className="app-card mt-4 p-4 sm:p-5">
        <h2 className="text-[14px] font-semibold">Focus timer and day limit</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="app-label">Daily study limit</span>
            <select className="app-input h-10" value={settings.dailyLimit} onChange={(e) => dispatch({ type: 'settings', patch: { dailyLimit: Number(e.target.value) } })}>
              {dailyLimitOptions.map((m) => (
                <option key={m} value={m}>
                  {m === 0 ? 'No limit' : formatDuration(m)}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="app-label">Focus block</span>
            <select className="app-input h-10" value={settings.focusMinutes} onChange={(e) => dispatch({ type: 'settings', patch: { focusMinutes: Number(e.target.value) } })}>
              {focusOptions.map((m) => (
                <option key={m} value={m}>
                  {m} minutes
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="app-label">Break length</span>
            <select className="app-input h-10" value={settings.breakMinutes} onChange={(e) => dispatch({ type: 'settings', patch: { breakMinutes: Number(e.target.value) } })}>
              {breakOptions.map((m) => (
                <option key={m} value={m}>
                  {m} minutes
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="mt-2 text-[11.5px] text-[#6b7280]">Changes save at once.</p>
      </section>

      <section className="app-card mt-4 p-4 sm:p-5">
        <h2 className="text-[14px] font-semibold">Categories and subjects</h2>
        <p className="mt-1 text-[12px] text-[#6b7280]">These appear as task categories and resource folders. Defaults include Academics, DSA, Development, Project, Revision, Personal, DBMS, Operating Systems and more.</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {subjects.map((s) => (
            <span key={s.id} className="app-chip">
              {s.name}
            </span>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <input
            className="app-input h-9 flex-1"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addCategory()
            }}
            placeholder="New category name, e.g. Internship"
          />
          <button type="button" className="app-btn app-btn-secondary h-9" onClick={addCategory}>
            <Plus /> Add category
          </button>
        </div>
      </section>

      <section className="app-card mt-4 p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-[14px] font-semibold">
          <Download className="size-4" /> Data and backup
        </h2>
        <p className="mt-1 text-[12px] text-[#6b7280]">Export tasks, resources, coding problems and projects. Uploaded files stay in this browser, so keep the original files too.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="app-btn app-btn-primary" onClick={exportJson}>
            <Download /> Export backup (JSON)
          </button>
          <button type="button" className="app-btn app-btn-secondary" onClick={exportCsv}>
            <Download /> Export tasks (CSV)
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { void importJson(e.target.files?.[0]); e.target.value = '' }} />
          <button type="button" className="app-btn app-btn-secondary" onClick={() => fileRef.current?.click()}>
            <Upload /> Import backup (JSON)
          </button>
        </div>
        <div className="mt-4 border-t border-[#e5e7eb] pt-4">
          <button type="button" className="app-btn app-btn-danger" onClick={clearAll}>
            Delete all my data
          </button>
        </div>
      </section>
    </div>
  )
}

