import test from "node:test";
import assert from "node:assert/strict";
import { app } from "../app.js";
import { pool } from "../db.js";
test("API rejects unauthenticated access, cross-origin mutations, and malformed login", async () => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    for (const path of [
      "/employees",
      "/employees/EMP002/reset-password",
      "/attendance",
      "/leaves",
      "/payslips",
      "/tickets",
      "/reports/attendance?month=2026-11",
    ]) {
      const res = await fetch(`${base}/api${path}`);
      assert.equal(res.status, 401, path);
    }
    const forbidden = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://untrusted.example",
        "X-Requested-With": "DarvinerOne",
      },
      body: "{}",
    });
    assert.equal(forbidden.status, 403);
    const malformed = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "DarvinerOne",
      },
      body: "{}",
    });
    assert.equal(malformed.status, 400);
    const missing = await fetch(`${base}/api/attendance/check-in`, {
      method: "POST",
    });
    assert.equal(missing.status, 403);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }
});
