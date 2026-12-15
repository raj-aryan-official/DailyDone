import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  FolderKanban,
  Library,
  ListTodo,
  Lock,
  Plus,
  Upload,
} from 'lucide-react'

import { Logo } from '../components/Logo'
import { Link } from '../lib/router'

const features = [
  {
    icon: <ListTodo />,
    title: 'Daily planner',
    body: 'Plan each day with tasks, priorities, time blocks, subtasks, notes, links and PDF or PPT attachments.',
    points: ['Quick add in one line', 'Time blocks and schedule', 'Revision reminders'],
  },
  {
    icon: <Code2 />,
    title: 'DSA tracker',
    body: 'Track every problem from To do to Solved. Save your approach, code and complexity in one place.',
    points: ['Statuses: To do, Attempted, Solved, Revise', 'Custom topics', 'Send a problem to Today'],
  },
  {
    icon: <Library />,
    title: 'Resource library',
    body: 'Keep links, notes and uploaded files in subject folders. Open a PDF or slide deck right in the app.',
    points: ['One place for links and files', 'Search and favourites', 'Reuse files for page ranges'],
  },
  {
    icon: <CalendarDays />,
    title: 'Calendar',
    body: 'See tasks, exams, revision dates and project deadlines in a week or month view. Move a task to another day.',
    points: ['Week and month views', 'Drag and drop reschedule', 'All deadlines in one grid'],
  },
  {
    icon: <FolderKanban />,
    title: 'Projects',
    body: 'Track mini-projects and hackathons with a checklist, links and related study material.',
    points: ['Checklist progress', 'GitHub and live links', 'Add checklist steps to Today'],
  },
]

const steps = [
  { n: '01', title: 'Add what matters today', body: 'Type a task in quick add, or open a full task with a time block, category and subtasks.' },
  { n: '02', title: 'Keep your work together', body: 'Attach files, links and resources to tasks. Log DSA problems and project steps as you go.' },
  { n: '03', title: 'Review your week', body: 'Open Calendar to see deadlines and tasks. Check your progress, revision list and study time.' },
]

export function HomePage() {
  const todayLabel = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <div className="min-h-dvh bg-white text-[#111827]">
      <header className="sticky top-0 z-30 border-b border-[#e5e7eb] bg-white/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" aria-label="DailyDone home" className="flex min-w-0 items-center gap-2">
            <Logo />
          </Link>
          <nav aria-label="Homepage" className="hidden items-center gap-6 text-[13.5px] font-medium text-[#6b7280] md:flex">
            <a href="#features" className="hover:text-[#111827]">Features</a>
            <a href="#workflow" className="hover:text-[#111827]">How it works</a>
            <a href="#privacy" className="hover:text-[#111827]">Privacy</a>
          </nav>
          <Link href="/today" className="app-btn app-btn-primary h-9">
            Open planner <ArrowRight />
          </Link>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-14 pb-16 sm:px-6 md:grid-cols-[1.05fr_0.95fr] md:pt-20 md:pb-24">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#e5e7eb] px-3 py-1 text-[12px] font-medium text-[#6b7280]">
              <span className="size-1.5 rounded-full bg-[#111827]" aria-hidden />
              Built for CSE students · Free · No sign-up
            </p>
            <h1 className="mt-5 text-[36px] leading-[1.05] font-semibold tracking-[-0.04em] sm:text-[52px]">
              Plan your semester.
              <br />
              Ship your projects.
              <br />
              Crack DSA.
            </h1>
            <p className="mt-5 max-w-[52ch] text-[15.5px] leading-[1.65] text-[#6b7280]">
              DailyDone is one calm workspace for daily study planning, DSA practice, resources and projects. Everything you need for a CSE week, without the clutter.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/today" className="app-btn app-btn-primary h-11 px-5 text-[14.5px]">
                Open planner <ArrowRight />
              </Link>
              <a href="#features" className="app-btn app-btn-secondary h-11 px-5 text-[14.5px]">
                See what is inside
              </a>
            </div>
            <p className="mt-4 flex items-center gap-1.5 text-[12.5px] text-[#6b7280]">
              <Lock className="size-3.5" /> Your data stays in your browser. No account and no cloud.
            </p>
          </div>

          {/* Product preview */}
          <div className="min-w-0" aria-hidden="true">
            <div className="rounded-2xl border border-[#e5e7eb] bg-white p-3 shadow-[0_24px_70px_rgb(0_0_0/0.08)] sm:p-4">
              <div className="flex items-center justify-between border-b border-[#e5e7eb] pb-3">
                <div>
                  <p className="text-[11px] font-medium tracking-wide text-[#9ca3af] uppercase">Today</p>
                  <p className="text-[15px] font-semibold tracking-tight">{todayLabel}</p>
                </div>
                <span className="app-chip">3 / 5 done</span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-[#e5e7eb] p-3">
                  <p className="text-[11px] text-[#6b7280]">Coding goal</p>
                  <p className="mt-0.5 text-[18px] font-semibold tabular-nums">2 / 2</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#f1f2f4]">
                    <div className="h-full w-full rounded-full bg-[#111827]" />
                  </div>
                </div>
                <div className="rounded-xl border border-[#e5e7eb] p-3">
                  <p className="text-[11px] text-[#6b7280]">Study time</p>
                  <p className="mt-0.5 text-[18px] font-semibold tabular-nums">2h 15m</p>
                  <p className="mt-1.5 text-[11px] text-[#6b7280]">Across 4 tasks</p>
                </div>
              </div>

              <div className="mt-3 rounded-xl border border-[#e5e7eb]">
                {[
                  { title: 'DBMS normalization notes', tag: 'Academics', done: true, time: '09:00' },
                  { title: 'Solve: Two Sum', tag: 'DSA', done: true, time: '10:30' },
                  { title: 'Build auth screen', tag: 'Project', done: false, time: '14:00' },
                  { title: 'Revise OS paging', tag: 'Revision', done: false, time: '' },
                ].map((t, i) => (
                  <div key={t.title} className={`flex items-center gap-2.5 px-3 py-2.5 ${i ? 'border-t border-[#e5e7eb]' : ''}`}>
                    <span className={`grid size-4 shrink-0 place-items-center rounded border ${t.done ? 'border-[#111827] bg-[#111827] text-white' : 'border-[#d1d5db]'}`}>
                      {t.done && <Check className="size-3" />}
                    </span>
                    <span className={`min-w-0 flex-1 truncate text-[12.5px] font-medium ${t.done ? 'text-[#6b7280] line-through' : ''}`}>{t.title}</span>
                    {t.time && (
                      <span className="hidden items-center gap-1 text-[11px] text-[#6b7280] sm:inline-flex">
                        <Clock className="size-3" />
                        {t.time}
                      </span>
                    )}
                    <span className="app-chip">{t.tag}</span>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between rounded-xl border border-dashed border-[#d1d5db] px-3 py-2.5 text-[12.5px] text-[#6b7280]">
                <span className="inline-flex items-center gap-2">
                  <Plus className="size-3.5" /> Quick add a task
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Upload className="size-3.5" /> PDF · PPT
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-16 border-y border-[#e5e7eb]">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
            <div className="max-w-2xl">
              <p className="text-[12px] font-semibold tracking-wide text-[#6b7280] uppercase">Five tools, one workspace</p>
              <h2 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.03em] sm:text-[34px]">Everything a CSE week needs. Nothing it does not.</h2>
              <p className="mt-3 text-[14.5px] leading-[1.65] text-[#6b7280]">
                Move between Today, Calendar, DSA Tracker, Resources and Projects from one sidebar. No tabs, no scattered notes.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f) => (
                <article key={f.title} className="app-card flex min-w-0 flex-col p-5">
                  <span className="grid size-9 place-items-center rounded-lg border border-[#e5e7eb] bg-[#f7f8fa] [&_svg]:size-4">{f.icon}</span>
                  <h3 className="mt-4 text-[15.5px] font-semibold tracking-tight">{f.title}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[#6b7280]">{f.body}</p>
                  <ul className="mt-4 space-y-1.5 border-t border-[#e5e7eb] pt-3">
                    {f.points.map((p) => (
                      <li key={p} className="flex items-start gap-2 text-[12.5px] text-[#374151]">
                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[#111827]" />
                        {p}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}

              <article className="app-card flex min-w-0 flex-col justify-between bg-[#f7f8fa] p-5">
                <div>
                  <span className="grid size-9 place-items-center rounded-lg border border-[#e5e7eb] bg-white [&_svg]:size-4">
                    <Clock />
                  </span>
                  <h3 className="mt-4 text-[15.5px] font-semibold tracking-tight">Focus timer</h3>
                  <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[#6b7280]">Start a focus block from any task. Finished minutes count towards your daily study time.</p>
                </div>
                <Link href="/today" className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium hover:underline">
                  Open Today <ArrowRight className="size-3.5" />
                </Link>
              </article>
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section id="workflow" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-16 sm:px-6 md:py-20">
          <div className="max-w-2xl">
            <p className="text-[12px] font-semibold tracking-wide text-[#6b7280] uppercase">How it works</p>
            <h2 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.03em] sm:text-[34px]">Start in under a minute.</h2>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {steps.map((s) => (
              <div key={s.n} className="app-card p-5">
                <span className="text-[12px] font-semibold tabular-nums text-[#9ca3af]">{s.n}</span>
                <h3 className="mt-3 text-[15.5px] font-semibold tracking-tight">{s.title}</h3>
                <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[#6b7280]">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Privacy */}
        <section id="privacy" className="scroll-mt-16 border-y border-[#e5e7eb]">
          <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-12 sm:px-6 md:flex-row md:items-center md:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-[#e5e7eb] bg-[#f7f8fa]">
                <Lock className="size-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[19px] font-semibold tracking-tight">Your data stays with you.</h2>
                <p className="mt-1 max-w-[62ch] text-[13.5px] leading-[1.6] text-[#6b7280]">
                  Tasks, problems, projects and resources live in this browser. Uploaded files stay on your device too. There is no account, no server database and no tracking. Use Settings to export a backup any time.
                </p>
              </div>
            </div>
            <Link href="/today" className="app-btn app-btn-primary h-10 shrink-0 self-start md:self-auto">
              Start planning <ArrowRight />
            </Link>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 md:py-24">
          <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] sm:text-[36px]">Ready for a clearer week?</h2>
          <p className="mx-auto mt-3 max-w-[48ch] text-[14.5px] leading-[1.65] text-[#6b7280]">
            Open your planner and add your first task for today. It takes one line.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/today" className="app-btn app-btn-primary h-11 px-6 text-[14.5px]">
              Open planner <ArrowRight />
            </Link>
            <Link href="/dsa" className="app-btn app-btn-secondary h-11 px-6 text-[14.5px]">
              Open DSA tracker
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e5e7eb]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-[12.5px] text-[#6b7280] sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <Logo compact size={24} />
            <span className="font-medium text-[#111827]">DailyDone</span>
            <span>· CSE study planner</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/today" className="hover:text-[#111827]">Today</Link>
            <Link href="/calendar" className="hover:text-[#111827]">Calendar</Link>
            <Link href="/resources" className="hover:text-[#111827]">Resources</Link>
            <Link href="/settings" className="hover:text-[#111827]">Settings</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
