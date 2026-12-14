INSERT INTO public.categories (id, name) VALUES
  (1, 'Учёба'),
  (2, 'Проект'),
  (3, 'Организация');

INSERT INTO public.tasks (id, title, completed, priority, category_id, created_at) VALUES
  (1, 'Изучить функции', true, 'medium', 1, '2026-11-01 09:00:00+03'),
  (4, 'Подготовить модель задач', false, 'high', 2, '2026-11-03 10:00:00+03'),
  (7, 'Проверить методы массивов', false, 'low', 1, '2026-11-01 11:00:00+03'),
  (10, 'Оформить README', true, 'medium', 3, '2026-11-02 09:00:00+03'),
  (13, 'Изучить работу с DOM', false, 'high', 1, '2026-11-01 08:00:00+03'),
  (16, 'Проверить ответы API', true, 'high', 2, '2026-11-02 11:00:00+03'),
  (19, 'Составить план занятий', false, 'medium', 3, '2026-11-03 09:00:00+03'),
  (22, 'Подобрать примеры кода', false, 'low', 2, '2026-11-03 11:00:00+03'),
  (25, 'Настроить структуру проекта', true, 'high', 2, '2026-11-04 09:00:00+03'),
  (28, 'Описать контракт API', false, 'medium', 2, '2026-11-04 10:00:00+03'),
  (31, 'Собрать список источников', true, 'low', 3, '2026-11-04 11:00:00+03'),
  (34, 'Подготовить демонстрацию', false, 'high', 2, '2026-11-05 09:00:00+03');

SELECT setval(
  pg_get_serial_sequence('public.categories', 'id'),
  (SELECT max(id) FROM public.categories),
  true
);

SELECT setval(
  pg_get_serial_sequence('public.tasks', 'id'),
  (SELECT max(id) FROM public.tasks),
  true
);
