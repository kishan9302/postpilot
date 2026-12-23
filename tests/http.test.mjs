import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import next from "next";
test("built routes enforce login, origin and webhook secrets", async (t) => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  process.env.APP_URL = "http://localhost:" + server.address().port;
  const app = next({
    dev: false,
    hostname: "127.0.0.1",
    port: server.address().port,
  });
  await app.prepare();
  server.on("request", app.getRequestHandler());

  t.after(async () => {
    server.closeAllConnections();
    server.close();
    await app.close();
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  for (const [route, status, headers] of [
    ["automation/run", 403, {}],
    [
      "automation/run",
      401,
      { origin: origin.replace("127.0.0.1", "localhost") },
    ],
    ["schedule", 403, {}],
    ["telegram", 403, {}],
  ]) {
    const response = await fetch(origin + "/api/" + route, {
      method: "POST",
      headers,
    });
    assert.equal(response.status, status, route);
  }
  const res = await fetch(origin + "/api/health/supabase");
  assert.equal(res.status, 200);
});
