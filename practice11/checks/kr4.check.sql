-- Проверки точного условия задания 2 КР4.
-- Исключение останавливает psql при -v ON_ERROR_STOP=1.
BEGIN;

DO $$
DECLARE
  selected_ids integer[];
  actual_default boolean;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tasks'
      AND column_name = 'created_at'
      AND data_type = 'timestamp with time zone'
      AND is_nullable = 'NO'
      AND column_default = 'CURRENT_TIMESTAMP'
  ) THEN
    RAISE EXCEPTION 'FAIL: created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP';
  END IF;
  RAISE NOTICE 'PASS: created_at type, NOT NULL and DEFAULT';

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.tasks'::regclass AND contype = 'p'
  ) THEN
    RAISE EXCEPTION 'FAIL: tasks PRIMARY KEY';
  END IF;
  RAISE NOTICE 'PASS: tasks PRIMARY KEY';

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'tasks'
      AND indexname = 'tasks_completed_priority_created_at_idx'
      AND indexdef LIKE '%(completed, priority, created_at, id)%'
  ) THEN
    RAISE EXCEPTION 'FAIL: filtering and sorting index';
  END IF;
  RAISE NOTICE 'PASS: filtering and sorting index';

  SELECT array_agg(id ORDER BY created_at ASC, id ASC) INTO selected_ids
  FROM public.tasks
  WHERE completed = false AND priority = 'high';
  IF selected_ids IS DISTINCT FROM ARRAY[13, 4, 34] THEN
    RAISE EXCEPTION 'FAIL: expected ordered ids [13,4,34], received %', selected_ids;
  END IF;
  RAISE NOTICE 'PASS: ordered query returns ids [13,4,34]';

  IF NOT EXISTS (
    SELECT 1 FROM public.tasks
    WHERE id = 13 AND category_id = 1
  ) THEN
    RAISE EXCEPTION 'FAIL: query must include category 1';
  END IF;
  RAISE NOTICE 'PASS: no unintended category filter';

  -- UPDATE DEFAULT проверяет значение по умолчанию без изменения sequence.
  UPDATE public.tasks SET completed = DEFAULT WHERE id = 1
    RETURNING completed INTO actual_default;
  IF actual_default IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'FAIL: completed DEFAULT false';
  END IF;
  RAISE NOTICE 'PASS: completed DEFAULT false';
END $$;

SELECT 'passed: 6' AS kr4_sql_checks;
ROLLBACK;
