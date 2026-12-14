SELECT id, title, completed, priority, created_at
FROM public.tasks
WHERE completed = false AND priority = 'high'
ORDER BY created_at ASC, id ASC;
