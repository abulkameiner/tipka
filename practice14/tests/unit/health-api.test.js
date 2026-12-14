import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createApp } from "../../src/app.js";
import { createRequestTracker } from "../../src/lifecycle.js";

async function probe(t, ping, ready = true) {
  const events = [];
  const tracker = createRequestTracker();
  const logger = { info: (event, data) => events.push({ event, ...data }) };
  const app = createApp({ store: { ping }, logger, tracker, getReady: () => ready });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = "http://127.0.0.1:" + server.address().port + "/api/health";
  const res = await fetch(url);
  const data = await res.json();
  assert.equal(events.length, 1);
  assert.equal(events[0].method, "GET");
  assert.equal(events[0].path, "/api/health");
  assert.equal(events[0].status, res.status);
  assert.equal(events[0].requestId, res.headers.get("x-request-id"));
  assert.equal(tracker.getActive(), 0);
  return { status: res.status, data };
}

test("GET /api/health возвращает время, память и ID запроса в логе", async (t) => {
  const { status, data } = await probe(t, async () => true);
  assert.equal(status, 200);
  assert.equal(data.status, "ok");
  assert.ok(Number.isInteger(data.uptime) && data.uptime >= 0);
  assert.ok(Number.isInteger(data.memory) && data.memory > 0);
});

test("GET /api/health отвечает 503, если СУБД недоступна", async (t) => {
  for (const ping of [
    async () => false,
    async () => {
      throw new Error("offline");
    },
  ]) {
    const { status, data } = await probe(t, ping);
    assert.equal(status, 503);
    assert.deepEqual(data, { status: "unavailable" });
  }
});

test("При остановке сервис исключается из обработки трафика", async (t) => {
  const { status, data } = await probe(t, async () => true, false);
  assert.equal(status, 503);
  assert.equal(data.status, "stopping");
});
