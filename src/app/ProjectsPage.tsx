import { CalendarPlus, ExternalLink, FolderKanban, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'

import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { Field, Input } from '../components/Field'
import type { Project, ProjectStatus, ProjectTask } from '../data'
import { cx } from '../lib/cx'
import { uid } from '../lib/format'
import { normalizeUrl } from '../lib/resources'
import type { Action, State } from '../lib/store'

const statuses: ProjectStatus[] = ['planned', 'in-progress', 'completed']
export const projectStatusLabels: Record<ProjectStatus, string> = { planned: 'Planned', 'in-progress': 'In progress', completed: 'Completed' }
const statusTone: Record<ProjectStatus, string> = {
  planned: 'bg-[#f7f8fa] text-[#6b7280]',
  'in-progress': 'bg-[#fffbeb] text-[#b45309]',
  completed: 'bg-[#f0fdf4] text-[#15803d]',
}

function progressOf(p: Project): number {
  const tasks = p.tasks ?? []
  if (tasks.length === 0) return p.status === 'completed' ? 100 : 0
  return Math.round((tasks.filter((t) => t.done).length / tasks.length) * 100)
}

export function ProjectsPage({ state, dispatch, notify, today }: { state: State; dispatch: (a: Action) => void; notify: (message: string, undo?: State) => void; today: string }) {
  const { projects, resources, items } = state
  const [editing, setEditing] = useState<Project | null>(null)
  const [open, setOpen] = useState(false)
  const [newTask, setNewTask] = useState<Record<string, string>>({})

  const save = (p: Project) => dispatch({ type: 'project.save', project: p })

  const remove = (p: Project) => {
    const snapshot = state
    dispatch({ type: 'project.remove', id: p.id })
    notify(`Deleted "${p.name}"`, snapshot)
  }

  const addChecklistTask = (project: Project) => {
    const title = (newTask[project.id] ?? '').trim()
    if (!title) return
    const task: ProjectTask = { id: uid(), title, done: false }
    save({ ...project, tasks: [...(project.tasks ?? []), task], status: project.status === 'completed' ? 'in-progress' : project.status })
    setNewTask((m) => ({ ...m, [project.id]: '' }))
  }

  const toggleChecklistTask = (project: Project, taskId: string, done: boolean) => {
    const tasks = (project.tasks ?? []).map((t) => (t.id === taskId ? { ...t, done } : t))
    const allDone = tasks.length > 0 && tasks.every((t) => t.done)
    save({ ...project, tasks, status: allDone ? 'completed' : project.status === 'completed' ? 'in-progress' : project.status })
  }

  const removeChecklistTask = (project: Project, taskId: string) => {
    save({ ...project, tasks: (project.tasks ?? []).filter((t) => t.id !== taskId) })
  }

  const addToPlanner = (project: Project, task: ProjectTask) => {
    const title = `${project.name}: ${task.title}`
    const exists = items.some((i) => i.kind === 'session' && i.date === today && i.title === title && !i.done)
    if (exists) {
      notify(`"${task.title}" is already in today's planner`)
      return
    }
    dispatch({
      type: 'add',
      items: [
        {
          id: uid(),
          kind: 'session',
          subject: state.subjects.some((s) => s.id === 'project') ? 'project' : (state.subjects[0]?.id ?? ''),
          title,
          minutes: 45,
          date: today,
          order: 0,
          priority: 'medium',
          notes: project.github ? `Repo: ${project.github}` : undefined,
          subtasks: (project.tasks ?? []).filter((t) => !t.done).map((t) => ({ id: uid(), title: t.title, done: t.id === task.id })),
        },
      ],
    })
    notify(`Added "${task.title}" to today's planner`)
  }

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight">Projects</h1>
          <p className="mt-0.5 text-[13px] text-[#6b7280]">Mini-projects, hackathons and final-year work. Progress comes from the checklist tasks you finish.</p>
        </div>
        <button type="button" className="app-btn app-btn-primary" onClick={() => { setEditing(null); setOpen(true) }}>
          <Plus /> New project
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="app-card mt-4 flex flex-col items-center gap-2 px-6 py-14 text-center">
          <FolderKanban className="size-6 text-[#9ca3af]" />
          <p className="text-[14.5px] font-medium">No projects yet</p>
          <p className="max-w-md text-[12.5px] text-[#6b7280]">Add a project with its repo, stack and checklist. Send checklist items to Today whenever you sit down to build.</p>
          <button type="button" className="app-btn app-btn-primary mt-2" onClick={() => { setEditing(null); setOpen(true) }}>
            <Plus /> New project
          </button>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {projects.map((p) => {
            const pct = progressOf(p)
            const attached = (p.resourceIds ?? []).map((id) => resources.find((r) => r.id === id)).filter(Boolean) as NonNullable<(typeof resources)[number]>[]
            return (
              <article key={p.id} className="app-card flex min-w-0 flex-col p-4">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-[15px] font-semibold">{p.name}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className={cx('app-chip', statusTone[p.status])}>{projectStatusLabels[p.status]}</span>
                      {p.deadline && <span className="app-chip">Due {p.deadline}</span>}
                    </div>
                  </div>
                  <button type="button" onClick={() => { setEditing(p); setOpen(true) }} aria-label={`Edit ${p.name}`} className="rounded-md p-1.5 text-[#6b7280] hover:bg-[#f7f8fa] hover:text-[#111827]">
                    <Pencil className="size-4" />
                  </button>
                  <button type="button" onClick={() => remove(p)} aria-label={`Delete ${p.name}`} className="rounded-md p-1.5 text-[#6b7280] hover:bg-[#fef2f2] hover:text-[#b91c1c]">
                    <Trash2 className="size-4" />
                  </button>
                </div>

                {p.description && <p className="mt-2 text-[13px] text-[#374151]">{p.description}</p>}

                {p.stack.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {p.stack.map((s) => (
                      <span key={s} className="app-chip">
                        {s}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-3">
                  <div className="flex items-center justify-between text-[12px] text-[#6b7280]">
                    <span>
                      {(p.tasks ?? []).filter((t) => t.done).length} / {(p.tasks ?? []).length} tasks done
                    </span>
                    <span className="tabular-nums">{pct}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#f1f2f4]">
                    <div className="h-full rounded-full bg-[#111827]" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                {/* Checklist */}
                <div className="mt-3">
                  <p className="mb-1.5 text-[11.5px] font-semibold tracking-wide text-[#6b7280] uppercase">Task checklist</p>
                  {(p.tasks ?? []).length === 0 ? (
                    <p className="text-[12.5px] text-[#6b7280]">No checklist tasks yet. Break the project into small steps.</p>
                  ) : (
                    <ul className="space-y-1">
                      {(p.tasks ?? []).map((t) => (
                        <li key={t.id} className="flex items-center gap-2 rounded-md border border-[#e5e7eb] px-2.5 py-1.5 text-[13px]">
                          <input type="checkbox" checked={t.done} onChange={(e) => toggleChecklistTask(p, t.id, e.target.checked)} />
                          <span className={cx('min-w-0 flex-1 truncate', t.done && 'text-[#6b7280] line-through')}>{t.title}</span>
                          {!t.done && (
                            <button type="button" className="rounded p-1 text-[#6b7280] hover:bg-[#f7f8fa] hover:text-[#111827]" title="Add to today's planner" aria-label={`Add ${t.title} to today's planner`} onClick={() => addToPlanner(p, t)}>
                              <CalendarPlus className="size-3.5" />
                            </button>
                          )}
                          <button type="button" className="rounded p-1 text-[#6b7280] hover:bg-[#f7f8fa] hover:text-[#111827]" aria-label={`Remove ${t.title}`} onClick={() => removeChecklistTask(p, t.id)}>
                            <X className="size-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-2 flex gap-2">
                    <input
                      value={newTask[p.id] ?? ''}
                      onChange={(e) => setNewTask((m) => ({ ...m, [p.id]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          addChecklistTask(p)
                        }
                      }}
                      placeholder="Add a checklist task"
                      className="app-input h-8 flex-1 text-[12.5px]"
                    />
                    <button type="button" className="app-btn app-btn-secondary h-8" onClick={() => addChecklistTask(p)}>
                      <Plus /> Add
                    </button>
                  </div>
                </div>

                {attached.length > 0 && (
                  <div className="mt-3">
                    <p className="mb-1.5 text-[11.5px] font-semibold tracking-wide text-[#6b7280] uppercase">Resources</p>
                    <div className="flex flex-wrap gap-1.5">
                      {attached.map((r) => (
                        <span key={r.id} className="app-chip">
                          {r.title}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {p.notes && <p className="mt-3 whitespace-pre-wrap border-t border-[#e5e7eb] pt-3 text-[12.5px] text-[#374151]">{p.notes}</p>}

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#e5e7eb] pt-3">
                  {p.github && (
                    <a href={p.github} target="_blank" rel="noopener noreferrer" className="app-btn app-btn-secondary h-8">
                      GitHub
                    </a>
                  )}
                  {p.live && (
                    <a href={p.live} target="_blank" rel="noopener noreferrer" className="app-btn app-btn-secondary h-8">
                      <ExternalLink /> Live site
                    </a>
                  )}
                  <span className="ml-auto text-[11.5px] text-[#9ca3af]">Created {new Date(p.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {open && (
        <ProjectDialog
          project={editing}
          resources={resources.filter((r) => !r.archived)}
          onClose={() => { setOpen(false); setEditing(null) }}
          onSave={(p) => {
            dispatch({ type: 'project.save', project: p })
            notify(editing ? `Saved "${p.name}"` : `Added "${p.name}"`)
            setOpen(false)
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}

function ProjectDialog({ project, resources, onClose, onSave }: { project: Project | null; resources: State['resources']; onClose: () => void; onSave: (p: Project) => void }) {
  const [name, setName] = useState(project?.name ?? '')
  const [description, setDescription] = useState(project?.description ?? '')
  const [github, setGithub] = useState(project?.github ?? '')
  const [live, setLive] = useState(project?.live ?? '')
  const [stack, setStack] = useState((project?.stack ?? []).join(', '))
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'planned')
  const [deadline, setDeadline] = useState(project?.deadline ?? '')
  const [notes, setNotes] = useState(project?.notes ?? '')
  const [resourceIds, setResourceIds] = useState<string[]>(project?.resourceIds ?? [])
  const [error, setError] = useState('')

  const save = () => {
    if (!name.trim()) {
      setError('Add a project name.')
      return
    }
    let finalGithub: string | undefined
    let finalLive: string | undefined
    if (github.trim()) {
      const n = normalizeUrl(github)
      if (!n) return setError('GitHub link is not a valid URL.')
      finalGithub = n
    }
    if (live.trim()) {
      const n = normalizeUrl(live)
      if (!n) return setError('Live link is not a valid URL.')
      finalLive = n
    }
    onSave({
      id: project?.id ?? uid(),
      name: name.trim(),
      description: description.trim() || undefined,
      github: finalGithub,
      live: finalLive,
      stack: stack.split(',').map((s) => s.trim()).filter(Boolean),
      status,
      deadline: deadline || undefined,
      notes: notes.trim() || undefined,
      resourceIds: resourceIds.length ? resourceIds : undefined,
      tasks: project?.tasks ?? [],
      createdAt: project?.createdAt ?? new Date().toISOString(),
    })
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={project ? 'Edit project' : 'New project'}
      width={560}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} className="ml-auto">
            Cancel
          </Button>
          <Button onClick={save}>{project ? 'Save' : 'Add project'}</Button>
        </>
      }
    >
      <div className="space-y-3.5 pb-4">
        <Field label="Project name">
          <Input data-autofocus value={name} onChange={(e) => setName(e.target.value)} placeholder="CampusConnect" />
        </Field>
        <Field label="Description" hint="Optional">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What does it do?" />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="GitHub link" hint="Optional">
            <Input value={github} onChange={(e) => setGithub(e.target.value)} placeholder="https://github.com/you/repo" />
          </Field>
          <Field label="Live website link" hint="Optional">
            <Input value={live} onChange={(e) => setLive(e.target.value)} placeholder="https://project.vercel.app" />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Technology stack" hint="Comma separated">
            <Input value={stack} onChange={(e) => setStack(e.target.value)} placeholder="React, Node, MongoDB" />
          </Field>
          <Field label="Status">
            <select className="app-input h-10" value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)}>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {projectStatusLabels[s]}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Deadline" hint="Optional">
          <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </Field>
        <Field label="Personal notes" hint="Optional">
          <textarea className="app-input min-h-20" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <div>
          <span className="app-label">Related resources</span>
          {resources.length === 0 ? (
            <p className="text-[12.5px] text-[#6b7280]">No resources in the library yet.</p>
          ) : (
            <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-[#e5e7eb] p-2">
              {resources.slice(0, 80).map((r) => (
                <label key={r.id} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-[13px] hover:bg-[#f7f8fa]">
                  <input type="checkbox" checked={resourceIds.includes(r.id)} onChange={(e) => setResourceIds((ids) => (e.target.checked ? [...ids, r.id] : ids.filter((x) => x !== r.id)))} />
                  <span className="truncate">{r.title}</span>
                </label>
              ))}
            </div>
          )}
        </div>
        {error && <p className="text-[12px] text-[#b91c1c]">{error}</p>}
      </div>
    </Dialog>
  )
}

