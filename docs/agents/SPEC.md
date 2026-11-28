# Gymapp – Target Spec (source of truth for the agent loop)

> The orchestrator plans ONLY from this file. Change what you want here, not in chat.

## Vision
The app feels like **Apple Notes**: open it and today's training is already there as a plain
list. No "start workout" button, no forms, no sheets. Tap a number, change it, leave the
field, and it's saved. Nothing else on screen.

**Behind** that simple front, every change is recorded, so the app builds a full **track
record**: how much you lifted per exercise over time, how often you trained, records,
volume, streak.

## Constraints (do not break)
- Single user (Joel). Email/password login stays. No sign-ups.
- Next.js 14 App Router, TypeScript, Tailwind v4, Supabase Postgres, PWA for iPhone, Vercel.
- Design: black/white only (light + dark), fine hairline table lines, clean SVG icons
  (lucide), no emojis, smooth subtle animations, Apple Health/Fitness feel.
- UI text in English. Code comments in German (existing convention).
- Never delete or rewrite existing workout history data.

## Features

### 1. Home = Today (Notes-style) – mostly exists
- [exists] List of today's exercises from the active plan, grouped by muscle group.
- [exists] Each row: exercise name + inline editable `weight kg × reps`, autosave on blur,
  saves only when the value changed.
- Each row shows a small hint of last time's value (e.g. "last: 80 × 8").
- Add a set inline (more than one set per exercise), Notes-style, no sheet.
- Add/remove an exercise for today directly in the list.
- Rest day: calm empty state ("Rest day"), nothing else.

### 2. Track record (the "behind")
- Every saved value is stored as a dated set in the workout history (one workout per day).
- Exercise detail (tap the exercise name): history list + line chart of top
  weight over time, best set, estimated 1RM, total volume.
- Streak: counts training continuity and expires after 3 days without training (exists
  in `lib/utils/streak.ts`, currently hidden from home).
- Calendar of training days (exists: `WorkoutCalendar`, currently hidden from home).

### 3. Analytics page
- [exists] Stats, records ranking, body weight + measurements, profile.
- Shows streak + calendar (moved here from home).
- Weekly summary: sessions this week, total volume, number of PRs.

### 4. Workout plan
- [exists] Multiple plans, one active, rotating days with exercise templates.

## Definition of Done
- Every feature above is implemented (or removed from this file by Joel).
- `npm run type-check`, `npm run lint`, `npm run build` all pass.
- No regressions in login, plan editing, analytics.
