import {
  Atom,
  BookOpen,
  Brain,
  Calculator,
  Code,
  Dna,
  Drama,
  Dumbbell,
  Feather,
  FlaskConical,
  Globe,
  Hourglass,
  Landmark,
  Languages,
  Leaf,
  Lightbulb,
  type LucideIcon,
  Microscope,
  Music,
  Palette,
  PenTool,
  Scale,
  Sigma,
  Telescope,
} from 'lucide-react'

import type { ISODate } from './lib/dates'

/** Icons a category or subject can wear. Keys are stored, so add new ones at the end. */
export const subjectIcons = {
  flask: FlaskConical,
  calculator: Calculator,
  book: BookOpen,
  hourglass: Hourglass,
  leaf: Leaf,
  atom: Atom,
  languages: Languages,
  globe: Globe,
  music: Music,
  palette: Palette,
  dumbbell: Dumbbell,
  code: Code,
  brain: Brain,
  microscope: Microscope,
  landmark: Landmark,
  pen: PenTool,
  sigma: Sigma,
  dna: Dna,
  telescope: Telescope,
  feather: Feather,
  scale: Scale,
  lightbulb: Lightbulb,
  drama: Drama,
} satisfies Record<string, LucideIcon>

export type IconKey = keyof typeof subjectIcons

export type Subject = {
  id: string
  name: string
  color: string
  icon: IconKey
}

/** Shown when a card points at a subject that has since been deleted. */
export const missingSubject: Subject = { id: '?', name: 'No subject', color: '#94a3b8', icon: 'book' }

export type Item = {
  id: string
  kind: 'session' | 'test'
  subject: string
  title: string
  subtitle?: string
  /** Sessions only. Tests do not count towards a day's total. */
  minutes: number
  date: ISODate
  /** Position within the day. */
  order: number
  testId?: string
  target?: number
  done?: boolean
  priority?: Priority
  notes?: string
  tags?: string[]
  subtasks?: Subtask[]
  /** Resources from the library attached to this task. */
  resourceIds?: string[]
  /** Day this task should be revised. */
  revisionDate?: ISODate
  /** Optional time block, HH:MM. */
  startTime?: string
  endTime?: string
  /** Website links attached directly to the task. */
  links?: TaskLink[]
}

export type TaskLink = { id: string; label?: string; url: string }
export type Priority = 'low' | 'medium' | 'high'
export type Subtask = { id: string; title: string; done: boolean }

export type ResourceType = 'link' | 'pdf' | 'ppt' | 'doc' | 'image' | 'video' | 'note' | 'code' | 'problem' | 'repo' | 'folder' | 'course' | 'assignment' | 'other'

export type ResourceStatus = 'unread' | 'learning' | 'done'

export type Resource = {
  id: string
  title: string
  description?: string
  type: ResourceType
  url?: string
  /** Key of the file in IndexedDB (see src/lib/files.ts). */
  fileId?: string
  fileName?: string
  fileSize?: number
  mime?: string
  subject?: string
  semester?: string
  topic?: string
  tags: string[]
  addedAt: string
  lastOpenedAt?: string
  favorite?: boolean
  pinned?: boolean
  status: ResourceStatus
  notes?: string
  revisionDate?: ISODate
  /** For PDFs and slides: the page or slide range attached to a task, e.g. "1-20". */
  pageRange?: string
  archived?: boolean
  /** Last page or slide read in the viewer. */
  progressPage?: number
}

export type ProblemStatus = 'todo' | 'attempted' | 'solved' | 'revise'

export type CodingProblem = {
  id: string
  title: string
  url?: string
  platform: string
  difficulty: 'Easy' | 'Medium' | 'Hard'
  topic: string
  pattern?: string
  status: ProblemStatus
  attempts: number
  minutes?: number
  language?: string
  code?: string
  approach?: string
  bruteForce?: string
  optimized?: string
  timeComplexity?: string
  spaceComplexity?: string
  mistakes?: string
  hintsUsed?: number
  confidence?: number
  solvedOn?: ISODate
  revisionDate?: ISODate
  createdAt: string
}

export type ProjectStatus = 'planned' | 'in-progress' | 'completed'
export type ProjectTask = { id: string; title: string; done: boolean }

export type Project = {
  id: string
  name: string
  description?: string
  github?: string
  live?: string
  stack: string[]
  status: ProjectStatus
  deadline?: ISODate
  progress?: number
  team?: string
  notes?: string
  resourceIds?: string[]
  tasks?: ProjectTask[]
  createdAt: string
}

export type Note = {
  id: string
  title: string
  body: string
  tags: string[]
  subject?: string
  createdAt: string
  updatedAt: string
}

export type JournalEntry = {
  date: ISODate
  learned?: string
  completed?: string
  difficulties?: string
  mistakes?: string
  improve?: string
  notes?: string
  tomorrow?: string
  energy?: number
  mood?: string
}

export type QuickLink = { id: string; label: string; url: string }

export type Prefs = {
  name: string
  semester?: string
  college?: string
  careerGoal?: string
  dailyCodingTarget: number
  dailyStudyTarget: number
  quickLinks: QuickLink[]
}

export const defaultPrefs: Prefs = {
  name: '',
  dailyCodingTarget: 2,
  dailyStudyTarget: 120,
  quickLinks: [],
}

export const problemStatusLabels: Record<ProblemStatus, string> = {
  todo: 'To do',
  attempted: 'Attempted',
  solved: 'Solved',
  revise: 'Revise',
}

export const dsaTopics = ['Arrays', 'Strings', 'Hashing', 'Binary Search', 'Linked Lists', 'Stack and Queue', 'Trees', 'Graphs', 'Recursion', 'Backtracking', 'Dynamic Programming', 'Greedy Algorithms', 'Sliding Window', 'Two Pointers', 'Heaps']

/** Task categories and resource subjects. New workspaces start with these. */
export const starterSubjects: Subject[] = [
  { id: 'academics', name: 'Academics', color: '#2563eb', icon: 'book' },
  { id: 'dsa', name: 'DSA', color: '#7c3aed', icon: 'code' },
  { id: 'development', name: 'Development', color: '#111827', icon: 'pen' },
  { id: 'project', name: 'Project', color: '#f97316', icon: 'lightbulb' },
  { id: 'revision', name: 'Revision', color: '#0891b2', icon: 'brain' },
  { id: 'personal', name: 'Personal', color: '#16a34a', icon: 'feather' },
  { id: 'dbms', name: 'DBMS', color: '#7c3aed', icon: 'book' },
  { id: 'os', name: 'Operating Systems', color: '#2563eb', icon: 'hourglass' },
  { id: 'cn', name: 'Computer Networks', color: '#0891b2', icon: 'globe' },
  { id: 'oop', name: 'OOP', color: '#f97316', icon: 'code' },
  { id: 'web', name: 'Web Development', color: '#16a34a', icon: 'pen' },
  { id: 'maths', name: 'Mathematics', color: '#475569', icon: 'calculator' },
]

export const resourceTypeLabels: Record<ResourceType, string> = {
  link: 'Website link',
  pdf: 'PDF document',
  ppt: 'PowerPoint presentation',
  doc: 'Word document',
  image: 'Image',
  video: 'Video link',
  note: 'Personal note',
  code: 'Code snippet',
  problem: 'Coding problem',
  repo: 'GitHub repository',
  folder: 'Folder',
  course: 'Course',
  assignment: 'Assignment',
  other: 'Other',
}

/** One stretch of real study: a ticked-off task or time in the focus timer. */
export type LogEntry = {
  id: string
  date: ISODate
  subject: string
  minutes: number
  itemId?: string
  source: 'done' | 'focus'
}

export type Settings = {
  /** Most minutes a day should hold. 0 turns the limit off. */
  dailyLimit: number
  focusMinutes: number
  breakMinutes: number
}

export const defaultSettings: Settings = { dailyLimit: 120, focusMinutes: 25, breakMinutes: 5 }

export const dailyLimitOptions = [0, 60, 90, 120, 180, 240]
export const focusOptions = [15, 25, 45, 50]
export const breakOptions = [5, 10, 15]
