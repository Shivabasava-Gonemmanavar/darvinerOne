import test from "node:test";
import assert from "node:assert/strict";
import {
  ensureEmployeeManagerColumn,
  ensurePdfUploadTables,
  ensureTicketPriorityColumn,
} from "../migrations.js";

test("ticket priority migration adds the column only when it is missing", async () => {
  const statements = [];
  const connection = {
    async execute(sql, values) {
      statements.push({ sql, values });
      return [[null]];
    },
    async query(sql) {
      statements.push({ sql });
    },
  };
  await ensureTicketPriorityColumn(connection, "darviner_one");
  assert.equal(statements.length, 2);
  assert.deepEqual(statements[0].values, ["darviner_one"]);
  assert.match(statements[1].sql, /ADD COLUMN priority/);

  statements.length = 0;
  connection.execute = async () => [[{ COLUMN_NAME: "priority" }]];
  await ensureTicketPriorityColumn(connection, "darviner_one");
  assert.equal(statements.length, 0);
});

test("PDF upload migration creates chunk tables and adds persistent attachment references", async () => {
  const statements = [];
  const connection = {
    async query(sql) {
      statements.push(sql);
    },
    async execute(sql) {
      statements.push(sql);
      return [[null]];
    },
  };
  await ensurePdfUploadTables(connection);
  assert.equal(statements.length, 8);
  assert.match(statements[0], /CREATE TABLE IF NOT EXISTS pdf_uploads/);
  assert.match(statements[1], /CREATE TABLE IF NOT EXISTS pdf_upload_chunks/);
  assert.match(statements[1], /ON DELETE CASCADE/);
  assert.match(statements[3], /ALTER TABLE leaves ADD COLUMN document_upload_id/);
  assert.match(statements[5], /ALTER TABLE payslips ADD COLUMN document_upload_id/);
  assert.match(statements[7], /ALTER TABLE pdf_uploads ADD COLUMN linked/);
});

test("manager migration adds a nullable employee reference and foreign key once", async () => {
  const statements = [];
  const connection = {
    async execute(sql, values) {
      statements.push({ sql, values });
      return [[null]];
    },
    async query(sql) {
      statements.push({ sql });
    },
  };
  await ensureEmployeeManagerColumn(connection, "darviner_one");
  assert.equal(statements.length, 4);
  assert.match(statements[1].sql, /ADD COLUMN manager_id VARCHAR\(32\) NULL/);
  assert.match(statements[3].sql, /ON DELETE SET NULL/);

  statements.length = 0;
  connection.execute = async (sql) => {
    if (sql.includes("INFORMATION_SCHEMA.COLUMNS"))
      return [[{ COLUMN_NAME: "manager_id" }]];
    return [[{ CONSTRAINT_NAME: "fk_employee_manager" }]];
  };
  await ensureEmployeeManagerColumn(connection, "darviner_one");
  assert.equal(statements.length, 0);
});
