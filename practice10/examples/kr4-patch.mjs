import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";

const server = createApp().listen(0, "127.0.0.1");
try {
  await once(server, "listening");
  const url = `http://127.0.0.1:${server.address().port}/api/tasks/4`;
  console.log("КР4. Задание 1. Рахманов А.А., ЭФБО-16-25");
  const before = await fetch(url);
  assert.equal(before.status, 200);
  const original = (await before.json()).data;
  assert.equal(original.completed, false);
  console.log(`GET ${url}: completed = ${original.completed}`);

  const body = { completed: true };
  console.log(`PATCH ${url}`);
  console.log("Content-Type: application/json");
  console.log(JSON.stringify(body));
  const response = await fetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  console.log(`HTTP ${response.status} ${response.statusText}`);
  console.log(JSON.stringify(result, null, 2));
  assert.equal(response.status, 200);
  assert.equal(result.data.id, 4);
  assert.equal(result.data.completed, true);

  const readBack = await fetch(url);
  assert.equal(readBack.status, 200);
  const saved = (await readBack.json()).data;
  assert.deepEqual(saved, result.data);
  console.log(`Повторный GET: completed = ${saved.completed}`);
  console.log("PASS: JSON разобран, статус изменён и подтверждён чтением.");
} finally {
  server.closeAllConnections();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
