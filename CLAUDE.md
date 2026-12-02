# Gymapp

Private single-user fitness PWA (iPhone). Next.js 14 App Router, TypeScript, Tailwind v4,
Supabase Postgres, deployed on Vercel. Target spec: `docs/agents/SPEC.md`.

## Layout
- `app/` routes: `/` (Today), `/workouts`, `/workoutplan`, `/analytics`, `/login`
- `actions/` server actions (mutations) → call `lib/db/*`
- `lib/db/` all Supabase queries; `lib/validation/` zod schemas; `lib/utils/` pure helpers
  (date, streak, cycle, calendar)
- `components/<area>/` UI by feature (plan, workout, analytics, weight, measurements, layout, ui)
- `supabase/migrations/` SQL, timestamp-prefixed; `types/database.ts` DB types
- `graphify-out/GRAPH_REPORT.md` codebase map: read it before searching broadly

## Conventions
- UI text English, code comments German.
- Design: black/white only (light + dark), hairline borders, lucide icons, no emojis.
- Server components fetch; client components only where interaction needs it.
- Never write code that deletes or rewrites existing workout history.

## Checks
`npm run type-check` · `npm run lint` · `npm run build` (no test runner in this project)

<!-- saturn-station -->
## Agent crew (Saturn Station)
- Code memory: `graphify query "<question>"` answers where/how questions from the code graph
  (free, no tokens). Overview: `graphify-out/GRAPH_REPORT.md`.
- Crew memory: `docs/agents/MEMORY.md` – lessons from earlier rounds.
- Spec: `docs/agents/SPEC.md` · progress: `docs/agents/PROGRESS.md` · roster: `docs/agents/crew.json`
<!-- /saturn-station -->
