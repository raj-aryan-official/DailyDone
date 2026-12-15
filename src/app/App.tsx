import { AnimatePresence, MotionConfig } from 'motion/react'
import { useCallback, useMemo, useRef, useState } from 'react'

import { Button } from '../components/Button'
import { Toast, type ToastState } from '../components/Toast'
import { todayISO } from '../lib/dates'
import { formatDuration } from '../lib/format'
import { navigate, useRoute } from '../lib/router'
import { usePlanner, type State } from '../lib/store'
import { SubjectsProvider } from '../lib/subjects'
import { CalendarPage } from './CalendarPage'
import { DsaPage } from './DsaPage'
import { FocusTimer } from './FocusTimer'
import { HomePage } from './HomePage'
import { ProjectsPage } from './ProjectsPage'
import { ResourcesPage } from './ResourcesPage'
import { SettingsPage } from './SettingsPage'
import { Shell } from './Shell'
import { TodayPage } from './TodayPage'

export function App() {
  const today = useMemo(() => todayISO(), [])
  const [state, dispatch] = usePlanner(today)
  const { items, subjects, settings } = state
  const route = useRoute()
  const [toast, setToast] = useState<ToastState>(null)
  const toastId = useRef(0)

  const notify = useCallback((message: string, undo?: State) => {
    setToast({
      id: ++toastId.current,
      message,
      action: undo ? { label: 'Undo', run: () => dispatch({ type: 'replace', state: undo }) } : undefined,
    })
  }, [dispatch])
  const dismissToast = useCallback(() => setToast(null), [])

  const path = route.path.replace(/\/+$/, '') || '/'
  const focusId = path.startsWith('/focus/') ? decodeURIComponent(path.slice(7)) : null
  const focusItem = focusId ? items.find((i) => i.id === focusId) : undefined

  if (path === '/') {
    return (
      <MotionConfig reducedMotion="user">
        <HomePage />
      </MotionConfig>
    )
  }

  let page
  if (path === '/today') page = <TodayPage state={state} dispatch={dispatch} today={today} notify={notify} anchor={route.params.get('d')} />
  else if (path === '/calendar') page = <CalendarPage state={state} dispatch={dispatch} today={today} notify={notify} anchor={route.params.get('d')} />
  else if (path === '/dsa') page = <DsaPage state={state} dispatch={dispatch} notify={notify} today={today} />
  else if (path === '/resources') page = <ResourcesPage state={state} dispatch={dispatch} notify={notify} today={today} />
  else if (path === '/projects') page = <ProjectsPage state={state} dispatch={dispatch} notify={notify} today={today} />
  else if (path === '/settings') page = <SettingsPage state={state} dispatch={dispatch} notify={notify} />
  else if (focusId) page = <TodayPage state={state} dispatch={dispatch} today={today} notify={notify} anchor={null} />
  else page = (
    <div className="mx-auto w-full max-w-md px-6 py-24 text-center">
      <h1 className="text-[20px] font-semibold">Page not found</h1>
      <p className="mt-1 text-[13.5px] text-[#6b7280]">This page does not exist in the planner.</p>
      <a href="/today" className="app-btn app-btn-primary mt-4">Go to Today</a>
    </div>
  )

  return (
    <MotionConfig reducedMotion="user">
      <SubjectsProvider subjects={subjects}>
        <Shell path={path} prefs={state.prefs}>
          {page}
        </Shell>

        <AnimatePresence>
          {focusItem && (
            <FocusTimer
              key={focusItem.id}
              item={focusItem}
              settings={settings}
              onComplete={(minutes) => {
                dispatch({ type: 'setDone', id: focusItem.id, done: true, today, minutes })
              }}
              onExit={(minutes) => {
                if (minutes > 0) {
                  dispatch({ type: 'logFocus', subject: focusItem.subject, minutes, date: today, itemId: focusItem.id })
                  notify(`Logged ${formatDuration(minutes)} of focus`)
                }
                navigate('/today')
              }}
            />
          )}
        </AnimatePresence>
        {focusId && !focusItem && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-white/95 p-6 text-center">
            <div>
              <p className="text-[17px] font-semibold">That task is no longer in your planner</p>
              <Button variant="pill" onClick={() => navigate('/today')} className="mt-4">
                Back to Today
              </Button>
            </div>
          </div>
        )}

        <Toast toast={toast} onDismiss={dismissToast} />
      </SubjectsProvider>
    </MotionConfig>
  )
}
