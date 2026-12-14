import assert from "node:assert/strict";
import { buildListTasksQuery } from "../src/query-builders.js";
import { createPool } from "../src/db.js";

const databaseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("Задайте TEST_DATABASE_URL или DATABASE_URL.");

const query = buildListTasksQuery({ completed: false });
console.log("КР4, задание 3: buildListTasksQuery({ completed: false })");
console.log("SQL:", query.text);
console.log("Параметры:", JSON.stringify(query.values));

const pool = createPool(databaseUrl);
try {
  const result = await pool.query(query);
  assert.ok(result.rows.length > 0, "Проверочный набор должен содержать невыполненные задачи.");
  assert.ok(result.rows.every((task) => task.completed === false));
  console.log("Запрос исполнен в PostgreSQL. Строк:", result.rowCount);
  console.log("id:", JSON.stringify(result.rows.map((task) => task.id)));
  console.log("Все completed === false:", result.rows.every((task) => task.completed === false));
} finally {
  await pool.end();
}
