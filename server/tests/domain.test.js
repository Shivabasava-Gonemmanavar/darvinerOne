import test from "node:test";
import assert from "node:assert/strict";
import {
  workingDates,
  allocateLeave,
  canManage,
  scope,
  date,
  leaveSchema,
  employeeSchema,
  pdf,
  indiaNow,
  ticketSchema,
  passwordResetSchema,
} from "../domain.js";
test("leave calculation excludes weekends and company holidays", () => {
  assert.deepEqual(workingDates("2026-11-13", "2026-11-17", ["2026-11-16"]), [
    "2026-11-13",
    "2026-11-17",
  ]);
});
test("invalid dates, reversed and excessive ranges are rejected", () => {
  assert.equal(date.safeParse("2026-02-30").success, false);
  assert.throws(() => workingDates("2026-11-17", "2026-11-13"));
  assert.throws(() => workingDates("2026-01-01", "2028-01-01"));
});
test("monthly allowance allocates excess days to LOP and resets each month", () => {
  const approved = [{ from: "2026-11-02", to: "2026-11-25" }];
  assert.deepEqual(
    allocateLeave(["2026-11-26", "2026-11-27", "2026-12-01"], approved, []),
    { paidDays: 1, lopDays: 2 },
  );
});
test("manager scope cannot edit another department or privileged users", () => {
  const manager = { id: "M1", role: "Manager", department: "HR" };
  assert.equal(
    canManage(manager, { role: "Employee", department: "HR" }),
    true,
  );
  assert.equal(
    canManage(manager, { role: "Employee", department: "QA" }),
    false,
  );
  assert.equal(canManage(manager, { role: "Admin", department: "HR" }), false);
  assert.deepEqual(scope({ id: "E1", role: "Employee" }), {
    sql: "e.id = ?",
    values: ["E1"],
  });
  assert.deepEqual(scope(manager), { sql: "e.department = ?", values: ["HR"] });
});
test("leave request works without attachment and rejects HTML attachments", () => {
  assert.equal(
    leaveSchema.safeParse({
      type: "Paid Leave",
      from: "2026-11-16",
      to: "2026-11-17",
      reason: "Personal",
    }).success,
    true,
  );
  assert.equal(
    pdf.safeParse("data:text/html;base64,PHNjcmlwdD4=").success,
    false,
  );
});
test("PDF schema accepts a 5 MB file payload and rejects payloads above the limit", () => {
  const prefix = "data:application/pdf;base64,JVBERi0";
  assert.equal(pdf.safeParse(prefix + "A".repeat(6_990_000)).success, true);
  assert.equal(pdf.safeParse(prefix + "A".repeat(7_000_000)).success, false);
});
test("ticket priority accepts supported values and defaults old clients to Normal", () => {
  const base = { subject: "Printer", description: "Paper jam" };
  assert.equal(ticketSchema.parse(base).priority, "Normal");
  for (const priority of ["Low", "High", "Medium", "Normal"])
    assert.equal(ticketSchema.parse({ ...base, priority }).priority, priority);
  assert.equal(
    ticketSchema.safeParse({ ...base, priority: "Urgent" }).success,
    false,
  );
});
test("employee passwords and leave balances are validated", () => {
  const employee = {
    id: "E1",
    name: "Employee",
    email: "employee@example.com",
    department: "QA",
    role: "Employee",
    password: "long-password-123",
    balance: 18,
  };
  assert.equal(employeeSchema.safeParse(employee).success, true);
  assert.equal(
    employeeSchema.safeParse({ ...employee, password: "123456" }).success,
    false,
  );
  assert.equal(
    employeeSchema.safeParse({ ...employee, balance: -1 }).success,
    false,
  );
});
test("administrator password resets require a usable password", () => {
  assert.equal(passwordResetSchema.safeParse({ password: "long-password-123" }).success, true);
  assert.equal(passwordResetSchema.safeParse({ password: "short" }).success, false);
});
test("attendance clock uses normalized Indian date and time", () => {
  const now = indiaNow();
  assert.match(now.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(now.time, /^\d{2}:\d{2}$/);
});
