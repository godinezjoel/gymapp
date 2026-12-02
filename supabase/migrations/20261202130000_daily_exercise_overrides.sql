-- ============================================================================
-- daily_exercise_overrides: Übung für heute hinzufügen/entfernen (T4)
--
-- Die Startseite zeigt die Übungen der Plan-Vorlage für den heutigen Zyklustag
-- (siehe cycle.ts). "Add/remove an exercise for today" darf weder die
-- Vorlage ändern (sonst wäre die Übung an jedem künftigen Zyklustag weg/da)
-- noch je protokollierte Sätze löschen (ADR: Historie bleibt unantastbar).
--
-- Eine eigene, schmale Tabelle statt workout_exercises: Sätze werden für
-- "heute" erst beim ersten Speichern eines Werts angelegt
-- (upsert_today_exercise_record) – vorher existiert gar keine Zeile, in die
-- sich ein "entfernt"-Status eintragen ließe. Diese Tabelle ist unabhängig
-- davon und hält nur "für dieses Datum zusätzlich/nicht anzuzeigen".
--
-- action = 'removed': eine Vorlagen-Übung für dieses Datum ausblenden.
-- action = 'added':   eine zusätzliche Übung für dieses Datum einblenden.
-- Unique (workout_date, exercise_id) + Upsert: "hinzufügen, dann wieder
-- entfernen" überschreibt denselben Datensatz statt Historie anzusammeln.
-- ============================================================================

create table daily_exercise_overrides (
  id           uuid primary key default gen_random_uuid(),
  workout_date date not null,
  exercise_id  uuid not null references exercises (id) on delete cascade,
  action       text not null check (action in ('added', 'removed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create unique index idx_daily_exercise_overrides_date_exercise
  on daily_exercise_overrides (workout_date, exercise_id);

-- Postgres indiziert FK-Spalten nicht automatisch
create index idx_daily_exercise_overrides_exercise_id on daily_exercise_overrides (exercise_id);

create trigger trg_daily_exercise_overrides_updated_at
  before update on daily_exercise_overrides
  for each row execute function set_updated_at();

alter table daily_exercise_overrides enable row level security;
-- Bewusst keine Policies: Zugriff ausschließlich serverseitig über den
-- service_role Key (ADR-03), analog zu allen übrigen Tabellen.
