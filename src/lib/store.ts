import { useEffect, useReducer } from 'react'

import {
  defaultPrefs,
  defaultSettings,
  starterSubjects,
  type CodingProblem,
  type Item,
  type JournalEntry,
  type LogEntry,
  type Note,
  type Prefs,
  type Project,
  type Resource,
  type Settings,
  type Subject,
} from '../data'
import type { ISODate } from './dates'
import { uid } from './format'

// Everything lives in this browser's localStorage under one key. Swap load and
// the save effect for API calls to keep plans in a database instead.
const KEY = 'study-planner:v2'
const LEGACY_KEY = 'study-planner:v1'

export type State = {
  items: Item[]
  subjects: Subject[]
  log: LogEntry[]
  settings: Settings
  resources: Resource[]
  problems: CodingProblem[]
  projects: Project[]
  notes: Note[]
  journal: JournalEntry[]
  prefs: Prefs
}

export type Action =
  | { type: 'add'; items: Item[] }
  | { type: 'update'; id: string; patch: Partial<Item> }
  | { type: 'item.attach'; id: string; resourceIds: string[] }
  | { type: 'item.detach'; id: string; resourceId: string }
  | { type: 'remove'; ids: string[] }
  | { type: 'move'; id: string; date: ISODate; index: number }
  | { type: 'setDone'; id: string; done: boolean; today: ISODate; minutes?: number }
  | { type: 'logFocus'; subject: string; minutes: number; date: ISODate; itemId?: string }
  | { type: 'subject.save'; subject: Subject }
  | { type: 'subject.remove'; id: string }
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'resource.save'; resource: Resource }
  | { type: 'resource.update'; id: string; patch: Partial<Resource> }
  | { type: 'resource.remove'; ids: string[] }
  | { type: 'problem.save'; problem: CodingProblem }
  | { type: 'problem.remove'; id: string }
  | { type: 'project.save'; project: Project }
  | { type: 'project.remove'; id: string }
  | { type: 'note.save'; note: Note }
  | { type: 'note.remove'; id: string }
  | { type: 'journal.save'; entry: JournalEntry }
  | { type: 'prefs'; patch: Partial<Prefs> }
  | { type: 'replace'; state: State }

function sortDay(items: Item[]) {
  return [...items].sort((a, b) => a.order - b.order)
}

/** Renumber one day's items 0..n in their current order. */
function renumber(items: Item[], date: ISODate, ordered?: Item[]): Item[] {
  const day = ordered ?? sortDay(items.filter((i) => i.date === date))
  const orders = new Map(day.map((it, i) => [it.id, i]))
  return items.map((it) => (orders.has(it.id) ? { ...it, order: orders.get(it.id)! } : it))
}

function itemsReducer(state: Item[], action: Action): Item[] {
  switch (action.type) {
    case 'add': {
      let next = [...state]
      for (const item of action.items) {
        const count = next.filter((i) => i.date === item.date).length
        // Tests go to the bottom of their day, sessions above any test.
        const firstTest = sortDay(next.filter((i) => i.date === item.date)).findIndex((i) => i.kind === 'test')
        const order = item.kind === 'session' && firstTest >= 0 ? firstTest - 0.5 : count
        next.push({ ...item, order })
        next = renumber(next, item.date)
      }
      return next
    }
    case 'update': {
      const before = state.find((i) => i.id === action.id)
      let next = state.map((i) => (i.id === action.id ? { ...i, ...action.patch } : i))
      if (before && action.patch.date && action.patch.date !== before.date) {
        next = next.map((i) => (i.id === action.id ? { ...i, order: 1e6 } : i))
        next = renumber(renumber(next, before.date), action.patch.date)
      }
      return next
    }
    case 'item.attach': {
      // Applied to the current item, so several uploads in one go never drop each other.
      return state.map((i) =>
        i.id === action.id ? { ...i, resourceIds: Array.from(new Set([...(i.resourceIds ?? []), ...action.resourceIds])) } : i,
      )
    }
    case 'item.detach': {
      return state.map((i) => (i.id === action.id ? { ...i, resourceIds: (i.resourceIds ?? []).filter((r) => r !== action.resourceId) } : i))
    }
    case 'remove': {
      const ids = new Set(action.ids)
      const dates = new Set(state.filter((i) => ids.has(i.id)).map((i) => i.date))
      let next = state.filter((i) => !ids.has(i.id))
      for (const d of dates) next = renumber(next, d)
      return next
    }
    case 'move': {
      const item = state.find((i) => i.id === action.id)
      if (!item) return state
      const target = sortDay(state.filter((i) => i.date === action.date && i.id !== action.id))
      const index = Math.max(0, Math.min(action.index, target.length))
      target.splice(index, 0, { ...item, date: action.date })
      let next = state.map((i) => (i.id === action.id ? { ...i, date: action.date } : i))
      next = renumber(next, action.date, target)
      if (item.date !== action.date) next = renumber(next, item.date)
      return next
    }
    default:
      return state
  }
}

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'setDone': {
      const item = state.items.find((i) => i.id === action.id)
      if (!item || !!item.done === action.done) return state
      const items = state.items.map((i) => (i.id === action.id ? { ...i, done: action.done } : i))
      // Ticking a card off logs whatever part of its time isn't logged yet
      // (focus time already counts), on the day it was done, never in the
      // future. Un-ticking takes the ticked time back; real focus time stays.
      const already = state.log.filter((l) => l.itemId === item.id).reduce((a, l) => a + l.minutes, 0)
      const minutes = action.minutes ?? Math.max(0, item.minutes - already)
      const entry: LogEntry = {
        id: uid(),
        date: item.date < action.today ? item.date : action.today,
        subject: item.subject,
        minutes,
        itemId: item.id,
        source: action.minutes != null ? 'focus' : 'done',
      }
      const log = action.done
        ? minutes > 0
          ? [...state.log, entry]
          : state.log
        : state.log.filter((l) => !(l.itemId === item.id && l.source === 'done'))
      return { ...state, items, log }
    }
    case 'logFocus':
      if (action.minutes <= 0) return state
      return {
        ...state,
        log: [...state.log, { id: uid(), date: action.date, subject: action.subject, minutes: action.minutes, itemId: action.itemId, source: 'focus' }],
      }
    case 'subject.save': {
      const exists = state.subjects.some((s) => s.id === action.subject.id)
      return {
        ...state,
        subjects: exists ? state.subjects.map((s) => (s.id === action.subject.id ? action.subject : s)) : [...state.subjects, action.subject],
      }
    }
    case 'subject.remove': {
      const gone = new Set(state.items.filter((i) => i.subject === action.id).map((i) => i.id))
      return {
        ...state,
        subjects: state.subjects.filter((s) => s.id !== action.id),
        items: itemsReducer(state.items, { type: 'remove', ids: [...gone] }),
      }
    }
    case 'settings':
      return { ...state, settings: { ...state.settings, ...action.patch } }
    case 'resource.save': {
      const exists = state.resources.some((r) => r.id === action.resource.id)
      return {
        ...state,
        resources: exists ? state.resources.map((r) => (r.id === action.resource.id ? action.resource : r)) : [action.resource, ...state.resources],
      }
    }
    case 'resource.update':
      return { ...state, resources: state.resources.map((r) => (r.id === action.id ? { ...r, ...action.patch } : r)) }
    case 'resource.remove': {
      const gone = new Set(action.ids)
      return {
        ...state,
        resources: state.resources.filter((r) => !gone.has(r.id)),
        items: state.items.map((i) => (i.resourceIds?.some((id) => gone.has(id)) ? { ...i, resourceIds: i.resourceIds.filter((id) => !gone.has(id)) } : i)),
        projects: state.projects.map((p) => (p.resourceIds?.some((id) => gone.has(id)) ? { ...p, resourceIds: p.resourceIds.filter((id) => !gone.has(id)) } : p)),
      }
    }
    case 'problem.save': {
      const exists = state.problems.some((p) => p.id === action.problem.id)
      return { ...state, problems: exists ? state.problems.map((p) => (p.id === action.problem.id ? action.problem : p)) : [action.problem, ...state.problems] }
    }
    case 'problem.remove':
      return { ...state, problems: state.problems.filter((p) => p.id !== action.id) }
    case 'project.save': {
      const exists = state.projects.some((p) => p.id === action.project.id)
      return { ...state, projects: exists ? state.projects.map((p) => (p.id === action.project.id ? action.project : p)) : [action.project, ...state.projects] }
    }
    case 'project.remove':
      return { ...state, projects: state.projects.filter((p) => p.id !== action.id) }
    case 'note.save': {
      const exists = state.notes.some((n) => n.id === action.note.id)
      return { ...state, notes: exists ? state.notes.map((n) => (n.id === action.note.id ? action.note : n)) : [action.note, ...state.notes] }
    }
    case 'note.remove':
      return { ...state, notes: state.notes.filter((n) => n.id !== action.id) }
    case 'journal.save': {
      const exists = state.journal.some((j) => j.date === action.entry.date)
      return { ...state, journal: exists ? state.journal.map((j) => (j.date === action.entry.date ? action.entry : j)) : [action.entry, ...state.journal] }
    }
    case 'prefs':
      return { ...state, prefs: { ...state.prefs, ...action.patch } }
    case 'replace':
      return action.state
    default:
      return { ...state, items: itemsReducer(state.items, action) }
  }
}

const extras = () => ({ resources: [] as Resource[], problems: [] as CodingProblem[], projects: [] as Project[], notes: [] as Note[], journal: [] as JournalEntry[], prefs: { ...defaultPrefs } })

export function emptyState(subjects: Subject[] = starterSubjects, settings: Settings = defaultSettings, prefs: Prefs = defaultPrefs): State {
  return { items: [], subjects, log: [], settings, ...extras(), prefs: { ...defaultPrefs, ...prefs } }
}

/** Older saves used more problem statuses; fold them into the four current ones. */
function migrateProblemStatus(status: string): CodingProblem['status'] {
  if (status === 'solved' || status === 'hints' || status === 'mastered') return 'solved'
  if (status === 'attempted') return 'attempted'
  if (status === 'needs-revision' || status === 'solution') return 'revise'
  return 'todo'
}

function migrateProjectStatus(status: string): Project['status'] {
  if (status === 'completed' || status === 'archived') return 'completed'
  if (status === 'development' || status === 'testing' || status === 'deployed') return 'in-progress'
  return 'planned'
}

function normalize(parsed: Partial<State>): State {
  const have = new Set((parsed.subjects ?? []).map((s) => s.id))
  const subjects = [...(parsed.subjects ?? []), ...starterSubjects.filter((s) => !have.has(s.id))]
  const problems = (Array.isArray(parsed.problems) ? parsed.problems : []).map((p) => ({ ...p, status: migrateProblemStatus(p.status) }))
  const projects = (Array.isArray(parsed.projects) ? parsed.projects : []).map((p) => ({
    ...p,
    status: migrateProjectStatus(p.status),
    tasks: Array.isArray(p.tasks) ? p.tasks : [],
  }))
  return {
    items: parsed.items ?? [],
    subjects,
    log: Array.isArray(parsed.log) ? parsed.log : [],
    settings: { ...defaultSettings, ...parsed.settings },
    resources: Array.isArray(parsed.resources) ? parsed.resources : [],
    problems,
    projects,
    notes: Array.isArray(parsed.notes) ? parsed.notes : [],
    journal: Array.isArray(parsed.journal) ? parsed.journal : [],
    prefs: { ...defaultPrefs, ...parsed.prefs, quickLinks: Array.isArray(parsed.prefs?.quickLinks) ? parsed.prefs!.quickLinks : [] },
  }
}

function load(_today: ISODate): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<State>
      if (Array.isArray(parsed.items) && Array.isArray(parsed.subjects)) return normalize(parsed)
    }
    // Round-one saves only had cards; keep them and add the default subjects.
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy) {
      const parsed = JSON.parse(legacy) as { items?: Item[] }
      if (Array.isArray(parsed.items)) return { ...emptyState(), items: parsed.items }
    }
  } catch {
    // Private mode or corrupt data: fall back to a fresh start.
  }
  return emptyState()
}

export function usePlanner(today: ISODate) {
  const [state, dispatch] = useReducer(reducer, today, load)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      // Storage full or blocked; the plan still works for this visit.
    }
  }, [state])
  return [state, dispatch] as const
}
