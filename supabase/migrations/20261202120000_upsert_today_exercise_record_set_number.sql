-- ============================================================================
-- upsert_today_exercise_record: zusätzlicher Satz pro Übung (Notizen-Look)
--
-- T3: "Add a set inline" auf der Startseite braucht mehr als einen Satz pro
-- Übung am heutigen Tag. Die bisherige Funktion kannte nur den ersten Satz
-- (set_number asc limit 1). Erweiterung um p_set_number (Default 1, also
-- unverändertes Verhalten für bestehende Aufrufer): sucht/schreibt genau den
-- Satz mit dieser Nummer statt immer den ersten.
--
-- create or replace statt neuer Funktion: der Parameter kommt mit Default ans
-- Ende, die Signatur bleibt für vorhandene Aufrufe ohne p_set_number gültig.
-- ============================================================================

create or replace function upsert_today_exercise_record(
  p_workout_date date,
  p_exercise_id  uuid,
  p_reps         int,
  p_weight_kg    numeric,
  p_set_number   int default 1
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_workout_id  uuid;
  v_exercise_id uuid;
  v_set_id      uuid;
  v_now         timestamptz := now();
begin
  select id into v_workout_id
    from public.workouts
   where workout_date = p_workout_date
   order by started_at asc
   limit 1;

  if v_workout_id is null then
    insert into public.workouts (workout_date, started_at, finished_at)
    values (p_workout_date, v_now, v_now)
    returning id into v_workout_id;
  end if;

  select we.id into v_exercise_id
    from public.workout_exercises we
   where we.workout_id = v_workout_id
     and we.exercise_id = p_exercise_id
   limit 1;

  if v_exercise_id is null then
    insert into public.workout_exercises (workout_id, exercise_id, order_index)
    select v_workout_id, p_exercise_id, coalesce(max(order_index) + 1, 0)
      from public.workout_exercises
     where workout_id = v_workout_id
    returning id into v_exercise_id;
  end if;

  select id into v_set_id
    from public.workout_sets
   where workout_exercise_id = v_exercise_id
     and set_number = p_set_number
   limit 1;

  if v_set_id is null then
    insert into public.workout_sets (workout_exercise_id, set_number, reps, weight_kg, is_completed, completed_at)
    values (v_exercise_id, p_set_number, p_reps, p_weight_kg, true, v_now);
  else
    update public.workout_sets
       set reps = p_reps,
           weight_kg = p_weight_kg,
           is_completed = true,
           completed_at = v_now
     where id = v_set_id;
  end if;
end;
$$;
