# Crew Memory

Lessons the crew learned in earlier rounds. The orchestrator adds a line when something
surprised it, and passes the relevant lines to the crew. Max 40 lines, newest first.

<!-- Format: - YYYY-MM-DD · <area> · <lesson in one sentence> -->
- 2026-12-02 · process · Don't write the commit hash into the log before committing: it changes with the commit. Git already has it.
- 2026-12-02 · tester · Run `npm run build` only for the FINAL check; type-check + lint are enough per task.
- 2026-11-28 · planning · Check whether a feature already exists (graphify query) before planning it: T1 was already built in c5e7493.
- 2026-08-27 · home · The home page is Notes-style: inline fields that autosave on blur, no sheets, modals or "start workout" button (components/plan/RecordField.tsx is the pattern).
- 2026-08-27 · data · Never delete or rewrite workout history; one workout row per day, sets are appended.
