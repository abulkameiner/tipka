import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createApp } from "../src/app.js";

const server = createApp().listen(0);
await new Promise((resolve) => server.once("listening", resolve));
const baseUrl = `http://localhost:${server.address().port}/api`;
after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

async function post(body) {
  return fetch(`${baseUrl}/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("КР3: GET completed=true возвращает 200 и массив только выполненных", async () => {
  const response = await fetch(`${baseUrl}/tasks?completed=true`);
  const tasks = await response.json();
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(tasks));
  assert.equal(tasks.length, 5);
  assert.ok(tasks.every((task) => task.completed === true));
});

for (const [label, body] of [
  ["отсутствующий title", {}],
  ["пустой title", { title: "" }],
  ["пробелы и табуляция", { title: "  \t\n " }],
  ["число вместо строки", { title: 12 }],
  ["null вместо строки", { title: null }],
  ["массив вместо объекта", []],
]) {
  test(`КР3: ${label} → 400, errors.title; GET после ошибки работает`, async () => {
    const response = await post(body);
    const payload = await response.json();
    assert.equal(response.status, 400);
    assert.equal(payload.error.code, "VALIDATION_ERROR");
    assert.ok(payload.errors.title);
    const health = await fetch(`${baseUrl}/health`);
    assert.equal(health.status, 200);
    const list = await fetch(`${baseUrl}/tasks`);
    assert.equal(list.status, 200);
    assert.equal((await list.json()).length, 12);
  });
}

test("КР3: некорректный JSON → 400 INVALID_JSON; сервер продолжает работу", async () => {
  const response = await fetch(`${baseUrl}/tasks`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: '{"title":',
  });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, "INVALID_JSON");
  assert.equal((await fetch(`${baseUrl}/tasks`)).status, 200);
});

test("КР3: валидный POST нормализует title, создаёт 201 и сохраняет задачу", async () => {
  const response = await post({ title: "  Подготовить КР3  ", categoryId: 2, priority: "high" });
  const { data: task } = await response.json();
  assert.equal(response.status, 201);
  assert.equal(task.id, 35);
  assert.equal(task.title, "Подготовить КР3");
  assert.equal(task.completed, false);
  assert.equal(response.headers.get("location"), "/api/tasks/35");
  const saved = await fetch(`${baseUrl}/tasks/35`);
  assert.deepEqual((await saved.json()).data, task);
  const tasks = await (await fetch(`${baseUrl}/tasks?completed=false`)).json();
  assert.ok(tasks.some((item) => item.id === 35 && item.title === task.title));
});
