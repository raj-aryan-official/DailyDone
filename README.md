# DailyDone — CSE study planner

A minimal white study workspace for B.Tech CSE students: daily planner, DSA
tracker, resource library, calendar and projects.

## Screens

- **Home** (`/`): landing page with an overview and a button to open the planner.
- **Today** (`/today`): date navigation, quick add, priorities, tasks, time
  blocks, daily coding goal, revision list, deadlines, quick-access links and a
  compact focus timer. Tasks support notes, start/end times, subtasks, website
  links, and PDF/PPT/file attachments.
- **Calendar** (`/calendar`): week and month views with drag-and-drop
  rescheduling for tasks, exams, revision dates and project deadlines.
- **DSA Tracker** (`/dsa`): problems with To do, Attempted, Solved and Revise
  statuses, default and custom topics, notes, code and revision dates.
- **Resources** (`/resources`): add a link, upload a file or create a note.
  Subject folders, search, favourites and grid/list views. PDFs and images open
  in the built-in viewer; other files download.
- **Projects** (`/projects`): project details, stack, links, resources and a
  checklist with progress. Checklist steps can be sent to Today.
- **Settings** (`/settings`): profile and goals, timer lengths, custom
  categories, JSON/CSV export, JSON import and data reset.

## Run it

```sh
bun install
bun run dev        # Vite dev server with the Worker
bun run build      # dist/client (assets) + dist/study_planner/index.js (Worker)
bun run typecheck
```

## Data

Everything lives in the browser: planner state in `localStorage`
(`study-planner:v2`, one-time migration from `study-planner:v1`) and uploaded
files in IndexedDB (`student-os-files`). There is no account or database.

## Code map

- `src/app/` holds the screens (`HomePage`, `TodayPage`, `CalendarPage`,
  `DsaPage`, `ResourcesPage`, `ProjectsPage`, `SettingsPage`), the layout
  (`Shell`), dialogs/editors and the resource and focus viewers.
- `src/components/` holds the shared UI: `Button`, `Dialog`, `Field`, `Input`,
  `Segmented`, `IconButton`, `ProgressRing`, `SubjectChip` and `Toast`.
- `src/lib/store.ts` is the reducer and localStorage persistence.
- `src/lib/files.ts` stores uploaded files in IndexedDB.
- `src/lib/resources.ts` handles URL normalization, file types and metadata.
- `src/data.ts` holds types, default categories and default settings.
- `src/styles.css` holds the white theme tokens and `.app-*` classes.
- `src/worker/index.ts` is the Cloudflare Worker: `GET /api/health`, a link
  metadata proxy at `GET /api/metadata` (blocks private hosts), a JSON 404 for
  other `/api` paths, and the app assets for everything else.

## Deploy with Freebuff Sites

`deploy.json` already points at the build output. After `bun run build`, deploy
it with the `sites_deploy` tool (or the Sites API) from this directory.
