import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, before, beforeEach, describe, test } from "node:test";
import { createPool } from "../src/db.js";
import { createStore } from "../src/store.js";

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl) {
  throw new Error("Укажите TEST_DATABASE_URL в .env.test. Проверки БД не могут быть пропущены.");
}
const parsedUrl = new URL(databaseUrl);
if (!["postgres:", "postgresql:"].includes(parsedUrl.protocol) ||
    decodeURIComponent(parsedUrl.pathname.slice(1)) !== "tip_kr4_test") {
  throw new Error("Разрешена только отдельная тестовая база tip_kr4_test. Таблицы другой базы не изменяются.");
}

describe("КР4: персистентность Store в настоящей PostgreSQL", { concurrency: false }, () => {
  let pool;
  let store;

  before(async () => {
    pool = createPool(databaseUrl);
    const identity = await pool.query("SELECT current_database() AS name");
    assert.equal(identity.rows[0].name, "tip_kr4_test");
    const schema = await readFile(new URL("../sql/01_schema.sql", import.meta.url), "utf8");
    const seed = await readFile(new URL("../sql/02_seed.sql", import.meta.url), "utf8");
    await pool.query("DROP TABLE IF EXISTS public.tasks, public.categories CASCADE");
    await pool.query(schema);
    await pool.query(seed);
    store = createStore(pool);
  });

  beforeEach(async () => {
    await store.reset();
    assert.equal((await store.listTasks({})).length, 12);
  });

  after(async () => {
    try {
      if (store) await store.reset();
    } finally {
      if (pool) await pool.end();
    }
  });

  test("создание: сохранённая задача читается через другой Pool", async () => {
    const created = await store.createTask({
      title: "Проверить персистентность КР4",
      priority: "high",
      categoryId: 2,
    });
    assert.equal(created.id, 35);
    assert.equal(created.completed, false);

    const readerPool = createPool(databaseUrl);
    try {
      const restored = await createStore(readerPool).getTask(created.id);
      assert.deepEqual(restored, created);
    } finally {
      await readerPool.end();
    }
  });

  test("обновление: изменения читаются после закрытия и создания Pool", async () => {
    const updated = await store.updateTask(4, {
      title: "Подготовить модель задач — проверено",
      completed: true,
      priority: "medium",
    });
    assert.equal(updated.completed, true);
    assert.equal(updated.title, "Подготовить модель задач — проверено");

    await pool.end();
    pool = createPool(databaseUrl);
    store = createStore(pool);
    const restored = await store.getTask(4);
    assert.deepEqual(restored, updated);
  });

  test("фикстуры сбрасывают статус и последовательность id перед следующим тестом", async () => {
    assert.equal((await store.getTask(4)).completed, false);
    const created = await store.createTask({ title: "Независимый тест", priority: "low", categoryId: 1 });
    assert.equal(created.id, 35);
  });

  test("обновление отсутствующей задачи возвращает null и не создаёт строку", async () => {
    assert.equal(await store.updateTask(999, { completed: true }), null);
    assert.equal(await store.getTask(999), null);
    assert.equal((await store.listTasks({})).length, 12);
  });
});
