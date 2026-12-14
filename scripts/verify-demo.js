import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import handler from "../api/index.js";
import { pool } from "../server/db.js";

const server = process.env.DEMO_BASE_URL
  ? null
  : handler.listen(0, "127.0.0.1");
if (server) await new Promise((resolve) => server.once("listening", resolve));
const base =
  process.env.DEMO_BASE_URL || `http://127.0.0.1:${server.address().port}`;
const suffix = randomBytes(4).toString("hex");
const employeeId = `TEST_E_${suffix}`,
  managerId = `TEST_M_${suffix}`;
const password = process.env.ADMIN_PASSWORD;
assert.ok(password, "ADMIN_PASSWORD is required to verify the demo");
const headers = {
  "Content-Type": "application/json",
  "X-Requested-With": "DarvinerOne",
};
async function request(
  path,
  { method = "GET", body, cookie, status = 200 } = {},
) {
  const response = await fetch(base + "/api" + path, {
    method,
    headers: { ...headers, ...(cookie ? { Cookie: cookie } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  assert.equal(
    response.status,
    status,
    `${method} ${path}: ${data.message || response.status}`,
  );
  return { data, cookie: response.headers.get("set-cookie")?.split(";")[0] };
}
const pass = (message) => console.log(`PASS: ${message}`);
let admin;
try {
  await request("/health");
  pass("cloud database connection");
  admin = (
    await request("/auth/login", {
      method: "POST",
      body: { email: process.env.ADMIN_EMAIL, password },
    })
  ).cookie;
  pass("admin login through the Vercel handler");
  for (const [id, role] of [
    [managerId, "Manager"],
    [employeeId, "Employee"],
  ]) {
    await request("/employees", {
      method: "POST",
      cookie: admin,
      status: 201,
      body: {
        id,
        name: `Demo Test ${role}`,
        department: `Demo_${suffix}`,
        role,
        ...(role === "Employee" ? { manager_id: managerId } : {}),
        email: `${id.toLowerCase()}@example.com`,
        password,
        balance: 18,
      },
    });
  }
  const oldEmployeeSession = (
    await request("/auth/login", {
      method: "POST",
      body: { email: `${employeeId.toLowerCase()}@example.com`, password },
    })
  ).cookie;
  const manager = (
    await request("/auth/login", {
      method: "POST",
      body: { email: `${managerId.toLowerCase()}@example.com`, password },
    })
  ).cookie;
  await request(`/employees/${employeeId}/reset-password`, {
    method: "POST",
    cookie: manager,
    status: 403,
    body: { password },
  });
  await request(`/employees/${employeeId}/reset-password`, {
    method: "POST",
    cookie: admin,
    body: { password },
  });
  await request("/auth/me", { cookie: oldEmployeeSession, status: 401 });
  const employee = (
    await request("/auth/login", {
      method: "POST",
      body: { email: `${employeeId.toLowerCase()}@example.com`, password },
    })
  ).cookie;
  const own = (await request("/employees", { cookie: employee })).data;
  assert.deepEqual(
    own.map((e) => e.id),
    [employeeId],
  );
  assert.equal(own[0].manager_id, managerId);
  assert.equal(own[0].manager_name, "Demo Test Manager");
  const team = (await request("/employees", { cookie: manager })).data;
  assert.equal(team.length, 2);
  assert.ok(team.every((e) => e.department === `Demo_${suffix}`));
  await request("/employees", {
    method: "POST",
    cookie: employee,
    status: 403,
    body: {},
  });
  pass("employee and manager data isolation");
  await request("/attendance/check-in", {
    method: "POST",
    cookie: employee,
    status: 201,
  });
  await request("/attendance/check-in", {
    method: "POST",
    cookie: employee,
    status: 409,
  });
  await request("/attendance/check-out", { method: "POST", cookie: employee });
  pass("attendance check-in, duplicate prevention, and checkout");
  const holidays = (await request("/holidays", { cookie: employee })).data.map(
    (h) => h.date,
  );
  const day = new Date();
  day.setUTCDate(day.getUTCDate() + 7);
  while (
    [0, 6].includes(day.getUTCDay()) ||
    holidays.includes(day.toISOString().slice(0, 10))
  )
    day.setUTCDate(day.getUTCDate() + 1);
  const from = day.toISOString().slice(0, 10);
  await request("/leaves", {
    method: "POST",
    cookie: employee,
    status: 201,
    body: {
      type: "Paid Leave",
      from,
      to: from,
      reason: `Demo verification ${suffix}`,
    },
  });
  const leave = (await request("/leaves", { cookie: manager })).data.find(
    (l) => l.employee_id === employeeId,
  );
  assert.ok(leave);
  await request(`/leaves/${leave.id}/decision`, {
    method: "PATCH",
    cookie: manager,
    body: { status: "Approved" },
  });
  await request(`/leaves/${leave.id}/decision`, {
    method: "PATCH",
    cookie: manager,
    body: { status: "Approved" },
    status: 409,
  });
  assert.equal(
    (await request("/auth/me", { cookie: employee })).data.balance,
    17,
  );
  pass("cross-session leave approval and exactly-once balance deduction");
  const pdfBytes = Buffer.alloc(5 * 1024 * 1024, 65);
  Buffer.from("%PDF-1.4\n").copy(pdfBytes);
  const pdf =
    "data:application/pdf;base64," + pdfBytes.toString("base64");
  const encodedPdf = pdf.slice(pdf.indexOf(",") + 1);
  const chunkSize = 3_000_000;
  const pdfChunks = [];
  for (let offset = 0; offset < encodedPdf.length; offset += chunkSize)
    pdfChunks.push(encodedPdf.slice(offset, offset + chunkSize));
  const { data: upload } = await request("/pdf-uploads", {
    method: "POST",
    cookie: admin,
    status: 201,
    body: {
      purpose: "payslip",
      fileName: "demo-test.pdf",
      totalChunks: pdfChunks.length,
    },
  });
  for (const [index, chunk] of pdfChunks.entries())
    await request(`/pdf-uploads/${upload.uploadId}/chunks`, {
      method: "POST",
      cookie: admin,
      body: { index, chunk },
    });
  await request(`/pdf-uploads/${upload.uploadId}/complete`, {
    method: "POST",
    cookie: admin,
  });
  await request("/payslips", {
    method: "POST",
    cookie: admin,
    status: 201,
    body: {
      employee_id: employeeId,
      month: from.slice(0, 7),
      uploadId: upload.uploadId,
    },
  });
  const slip = (await request("/payslips", { cookie: employee })).data[0];
  const downloadMeta = (
    await request(`/payslips/${slip.id}?chunk=meta`, { cookie: employee })
  ).data;
  assert.equal(downloadMeta.totalChunks, 3);
  const downloaded = [];
  for (let index = 0; index < downloadMeta.totalChunks; index++)
    downloaded.push(
      (
        await request(`/payslips/${slip.id}?chunk=${index}`, {
          cookie: employee,
        })
      ).data.chunk,
    );
  assert.equal(
    `data:application/pdf;base64,${downloaded.join("")}`,
    pdf,
  );
  await request(`/payslips/${slip.id}`, { cookie: manager, status: 404 });
  pass("PDF persistence and private salary slip access");
  await request("/tickets", {
    method: "POST",
    cookie: employee,
    status: 201,
    body: {
      subject: "Demo test",
      description: "Verifying live ticket resolution",
    },
  });
  const ticket = (await request("/tickets", { cookie: manager })).data.find(
    (t) => t.employee_id === employeeId,
  );
  await request(`/tickets/${ticket.id}`, {
    method: "PATCH",
    cookie: manager,
    body: { status: "Resolved" },
  });
  assert.equal(
    (await request("/tickets", { cookie: employee })).data[0].status,
    "Resolved",
  );
  await request(`/reports/leaves?month=${from.slice(0, 7)}`, {
    cookie: manager,
  });
  pass("live ticket resolution and monthly reports");
  await request("/auth/logout", { method: "POST", cookie: employee });
  await request("/auth/me", { cookie: employee, status: 401 });
  pass("session revocation");
} finally {
  try {
    if (admin) {
      for (const id of [employeeId, managerId])
        await request(`/employees/${id}`, { method: "DELETE", cookie: admin });
      await request("/auth/logout", { method: "POST", cookie: admin });
    }
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }
}
