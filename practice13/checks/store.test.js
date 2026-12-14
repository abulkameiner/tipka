import assert from "node:assert/strict";
import { test } from "node:test";

import { createStore } from "../src/store.js";

test("updatePriorities изменяет две задачи на одном соединении и выполняет COMMIT", async () => {
  const calls = [];
  const client = {
    async query(query) {
      if (typeof query === "string") return calls.push(query);
      calls.push(query.values);
      const [priority, id] = query.values;
      return { rows: [{ id, priority }] };
    },
    release() {
      calls.push("release");
    },
  };
  const store = createStore({ connect: async () => client });
  const changes = [
    { id: 1, priority: "low" },
    { id: 4, priority: "high" },
  ];
  const results = [];
  await store.updatePriorities(changes, (row) => results.push(row));
  assert.deepEqual(results, changes);
  assert.deepEqual(calls, ["BEGIN", ["low", 1], ["high", 4], "COMMIT", "release"]);
});

test("updatePriorities откатывает изменения, если вторая задача не найдена", async () => {
  const calls = [];
  const client = {
    async query(query) {
      if (typeof query === "string") return calls.push(query);
      calls.push(query.values);
      return { rows: query.values[1] === 1 ? [{ id: 1, priority: "low" }] : [] };
    },
    release() {
      calls.push("release");
    },
  };
  const store = createStore({ connect: async () => client });
  const changes = [
    { id: 1, priority: "low" },
    { id: 999, priority: "high" },
  ];
  await assert.rejects(store.updatePriorities(changes), /Нет задачи 999/);
  assert.deepEqual(calls, ["BEGIN", ["low", 1], ["high", 999], "ROLLBACK", "release"]);
});

test("reset выполняет команды одним client и COMMIT", async () => {
  const calls = [];
  const client = {
    query: async (text) => {
      calls.push(String(text).slice(0, 24));
      return { rows: [], rowCount: 0 };
    },
    release() {
      calls.push("release");
    },
  };
  const pool = { connect: async () => client };
  await createStore(pool).reset();
  assert.equal(calls[0], "BEGIN");
  assert.ok(calls.includes("COMMIT"));
  assert.equal(calls.at(-1), "release");
});

test("ошибка reset делает ROLLBACK и release", async () => {
  const calls = [];
  const client = {
    async query(text) {
      calls.push(String(text).startsWith("BEGIN") ? "BEGIN" : String(text).slice(0, 8));
      if (String(text).startsWith("DELETE FROM public.tasks")) {
        throw new Error("fail");
      }
      return { rows: [] };
    },
    release() {
      calls.push("release");
    },
  };

  await assert.rejects(() => createStore({ connect: async () => client }).reset());
  assert.ok(calls.includes("ROLLBACK"));
  assert.ok(calls.includes("release"));
});

test("listTasks передаёт параметризованный запрос", async () => {
  const pool = {
    async query(arg) {
      return { rows: arg };
    },
  };
  const rows = await createStore(pool).listTasks({
    completed: false,
    priority: null,
    categoryId: null,
    q: "%_",
  });
  assert.equal(rows.text.includes("%_"), false);
  assert.deepEqual(rows.values, [false, "%\\%\\_%"]);
});
