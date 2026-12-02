# Agent Progress

STATUS: DONE

<!--
STATUS values (only the orchestrator changes them):
  PLANNING  – no tasks yet, next /build run creates them from SPEC.md
  WORKING   – tasks in progress
  BLOCKED   – only [!] tasks left, needs Joel
  DONE      – everything checked + final build passed (the loop script stops)

Task format (one line each, keep it short):
  - [ ] T1 Title | files: a.tsx, b.ts | accept: what must be true
  [ ] open   [x] done   [!] blocked (reason after "— ")
-->

## Tasks

- [x] T1 Autosave writes each saved value as a dated set (one workout per day) | files: actions/, lib/db/, lib/validation/ | accept: editing weight×reps on home and blurring persists a workout_set dated today; the same exercise edited twice the same day reuses one workout row; never deletes prior history
- [x] T2 Last-time hint on each home row | files: app/page.tsx, components/workout/, lib/db/ | accept: each exercise row shows the most recent previous set as "last: 80 × 8"; rows with no prior set show nothing; value comes from history, not the active plan
- [x] T3 Add a set inline on home (multiple sets per exercise) | files: app/page.tsx, components/workout/, actions/ | accept: a Notes-style inline "add set" control adds another editable weight×reps row under an exercise with no sheet/modal; the new set autosaves on blur into today's workout
- [x] T4 Add/remove an exercise for today inline | files: app/page.tsx, components/workout/, actions/ | accept: can add an exercise to today's list and remove one inline (no sheet); removing today's entry does not delete historical sets; added exercise appears grouped by muscle group
- [x] T5 Rest-day empty state on home | files: app/page.tsx, components/workout/ | accept: when the active plan has no exercises for today, home shows only a calm "Rest day" empty state, nothing else; a training day still shows the list
- [x] T6 Exercise detail page | files: app/, components/workout/, lib/db/, lib/utils/ | accept: tapping an exercise name opens a detail view with history list, line chart of top weight over time, best set, estimated 1RM, and total volume; computed from stored sets only
- [x] T7 Analytics shows streak + calendar | files: app/analytics/page.tsx, components/analytics/ | accept: the analytics page renders the existing streak (lib/utils/streak.ts) and WorkoutCalendar; home remains free of both
- [x] T8 Analytics weekly summary | files: app/analytics/page.tsx, components/analytics/, lib/db/ | accept: analytics shows sessions this week, total volume this week, and number of PRs; values computed from stored sets/records

## Log
<!-- one line per /build run: YYYY-MM-DD | task | PASS/FAIL/BLOCKED | commit -->
2026-11-28 | T1 Autosave writes each saved value as a dated set | PASS | 92e57c1 (already in c5e7493)
2026-11-28 | T2 Last-time hint on each home row | PASS | 7f615f0
2026-12-02 | T3 Add a set inline on home | PASS | d976791
2026-12-02 | T4 Add/remove an exercise for today inline | PASS | c79d748
2026-12-02 | T5 Rest-day empty state on home | PASS | 0d6229a
2026-12-02 | T6 Exercise detail page | PASS | f9b63a4
2026-12-02 | T7 Analytics shows streak + calendar | PASS | 3718b1a
2026-12-02 | T8 Analytics weekly summary | PASS | 7f027fd
2026-12-02 | FINAL full app check | PASS | -
