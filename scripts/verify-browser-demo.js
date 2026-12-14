import { chromium, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { pool } from "../server/db.js";

const base = process.env.DEMO_BASE_URL || "http://127.0.0.1:5175";
const subject = `Browser verification ${randomBytes(5).toString("hex")}`;
const browser = await chromium.launch({ channel: "msedge", headless: true });
async function login(email, viewport) {
  const context = await browser.newContext({
    viewport: viewport || { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  await page.goto(base);
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Dashboard", exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await expect(
    page.getByText("Refreshing records…", { exact: true }),
  ).toBeHidden({ timeout: 30000 });
  return page;
}
try {
  const admin = await login(process.env.ADMIN_EMAIL);
  await admin.getByRole("button", { name: "Employees", exact: true }).click();
  await expect(
    admin.getByRole("cell", { name: "EMP002", exact: true }),
  ).toBeVisible();
  console.log("PASS: administrator browser login and employee directory");
  const employee = await login("rahul@company.com");
  const manager = await login("priya@company.com");
  await manager
    .getByRole("button", { name: "Issue Tickets", exact: true })
    .click();
  await employee
    .getByRole("button", { name: "Issue Tickets", exact: true })
    .click();
  await employee
    .getByRole("button", { name: "Raise Ticket", exact: true })
    .click();
  const dialog = employee.getByRole("dialog");
  await dialog.getByLabel("Subject", { exact: true }).fill(subject);
  await dialog
    .getByLabel("Description", { exact: true })
    .fill("Verifying automatic updates across browser sessions.");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 30000 });
  const managerRow = manager.getByRole("row").filter({ hasText: subject });
  await expect(managerRow).toBeVisible({ timeout: 35000 });
  await managerRow
    .getByRole("button", { name: "Resolve", exact: true })
    .click();
  await expect(
    employee
      .getByRole("row")
      .filter({ hasText: subject })
      .getByText("Resolved", { exact: true }),
  ).toBeVisible({ timeout: 35000 });
  console.log(
    "PASS: employee ticket creation and manager resolution synchronize between browsers",
  );
  const mobile = await login(process.env.ADMIN_EMAIL, {
    width: 390,
    height: 844,
  });
  await mobile
    .getByRole("button", { name: "Toggle navigation", exact: true })
    .click();
  await mobile.getByRole("button", { name: "My Profile", exact: true }).click();
  await expect(
    mobile.getByRole("heading", { name: "My Profile", exact: true }),
  ).toBeVisible();
  console.log("PASS: mobile login and navigation");
} finally {
  await browser.close();
  try {
    await pool.execute(
      "DELETE FROM tickets WHERE subject=? AND employee_id='EMP002'",
      [subject],
    );
  } finally {
    await pool.end();
  }
}
