import assert from "node:assert/strict";
import { createPool } from "../src/db.js";
import { createStore } from "../src/store.js";

const pool = createPool("postgresql://kr5_student@127.0.0.1:5545/tip_kr5_test");
const store = createStore(pool);

async function snapshot(label) {
  const { rows } = await pool.query(
    "SELECT id, priority FROM public.tasks WHERE id IN (1, 4) ORDER BY id",
  );
  assert.equal(rows.length, 2);
  console.log(label, rows.map((row) => `id=${row.id} ${row.priority}`).join(" | "));
  return rows;
}

try {
  const { rows } = await pool.query("SELECT current_database() AS db, inet_server_port() AS port");
  console.log(`PostgreSQL  ${rows[0].db}  127.0.0.1:${rows[0].port}`);
  const before = await snapshot("SELECT до BEGIN    ");
  const changes = [
    { id: 1, priority: before[0].priority === "low" ? "high" : "low" },
    { id: 4, priority: "urgent" },
  ];
  const updated = [];
  await assert.rejects(
    store.updatePriorities(changes, ({ id, priority }) => {
      updated.push({ id, priority });
      console.log(`BEGIN -> UPDATE 1   RETURNING id=${id}, priority=${priority}`);
    }),
    (error) => {
      assert.equal(error.code, "23514");
      assert.equal(error.constraint, "tasks_priority_allowed");
      console.log(`UPDATE 2            id=${changes[1].id}, priority=${changes[1].priority}`);
      console.log(`SQLSTATE ${error.code}      CHECK ${error.constraint}`);
      return true;
    },
  );
  assert.deepEqual(updated, [changes[0]]);
  const after = await snapshot("SELECT после ROLLBACK");
  assert.deepEqual(after, before);
  console.log("OK  Первая операция отменена. Обе строки совпадают с исходными.");
} finally {
  await pool.end();
}
