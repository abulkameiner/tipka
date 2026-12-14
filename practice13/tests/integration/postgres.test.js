import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { createApp } from "../../src/app.js";
import { createPool } from "../../src/db.js";

const pool = createPool("postgresql://kr5_student@127.0.0.1:5545/tip_kr5_test");
const app = createApp({ pool, enableDebugReset: false });
const headers = { "Content-Type": "application/json" };
let server, url;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  url = `http://127.0.0.1:${server.address().port}/api/tasks`;
  const { rows } = await pool.query("SELECT current_database() AS db");
  assert.equal(rows[0].db, "tip_kr5_test");
  console.log(`HTTP ${url}  ->  PostgreSQL ${rows[0].db}`);
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

const cleanup = (id) => pool.query("DELETE FROM public.tasks WHERE id = $1", [id]);

async function fixture(t) {
  const { rows } = await pool.query(
    "INSERT INTO public.tasks (title, priority, category_id) VALUES ($1, $2, $3) RETURNING id",
    ["Тест КР5", "medium", 1],
  );
  const id = rows[0].id;
  t.after(() => cleanup(id));
  return id;
}

test("POST 201 и SELECT созданной задачи", async (t) => {
  const task = { title: "Сдать КР5", priority: "high", categoryId: 1 };
  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(task),
  });
  assert.equal(res.status, 201);
  const { data } = await res.json();
  t.after(() => cleanup(data.id));
  const { rows } = await pool.query(
    'SELECT title, priority, category_id AS "categoryId" FROM public.tasks WHERE id = $1',
    [data.id],
  );
  assert.deepEqual(rows, [task]);
  console.log(`SELECT id=${data.id}  title="${rows[0].title}"  priority=${rows[0].priority}`);
});

test("PATCH 200 и SELECT нового значения", async (t) => {
  const id = await fixture(t);
  const res = await fetch(`${url}/${id}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ completed: true }),
  });
  assert.equal(res.status, 200);
  const { rows } = await pool.query("SELECT completed FROM public.tasks WHERE id = $1", [id]);
  assert.equal(rows[0].completed, true);
  console.log(`SELECT id=${id}  completed=${rows[0].completed}`);
});

test("PATCH 400 и SELECT исходного приоритета", async (t) => {
  const id = await fixture(t);
  const res = await fetch(`${url}/${id}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ priority: "urgent" }),
  });
  assert.equal(res.status, 400);
  const { rows } = await pool.query("SELECT priority FROM public.tasks WHERE id = $1", [id]);
  assert.equal(rows[0].priority, "medium");
  console.log(`SELECT id=${id}  priority=${rows[0].priority}`);
});

test("DELETE 204 и SELECT без строк", async (t) => {
  const id = await fixture(t);
  const res = await fetch(`${url}/${id}`, { method: "DELETE" });
  assert.equal(res.status, 204);
  const { rowCount } = await pool.query("SELECT id FROM public.tasks WHERE id = $1", [id]);
  assert.equal(rowCount, 0);
  console.log(`SELECT id=${id}  строк=${rowCount}`);
});
