import mysql from "mysql2/promise";
import { readFile } from "node:fs/promises";
import bcrypt from "bcryptjs";
import { connectionOptions, database, pool } from "./db.js";
import { defaultData } from "./seedData.js";
import { provisionAdmin } from "./provisionAdmin.js";
import {
  ensureEmployeeManagerColumn,
  ensurePdfUploadTables,
  ensureTicketPriorityColumn,
} from "./migrations.js";
const connection = await mysql.createConnection(connectionOptions);
try {
  if (process.env.DB_CREATE_DATABASE !== "false")
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  await connection.query(`USE \`${database}\``);
  const schema = await readFile(
    new URL("../database/schema.sql", import.meta.url),
    "utf8",
  );
  for (const sql of schema.split(";").filter((part) => part.trim()))
    await connection.query(sql);
  await ensureTicketPriorityColumn(connection, database);
  await ensureEmployeeManagerColumn(connection, database);
  await ensurePdfUploadTables(connection);
  if (process.env.SEED_DEMO === "true") {
    const password = process.env.SEED_PASSWORD;
    if (!password || password.length < 12)
      throw new Error("Set SEED_PASSWORD to at least 12 characters");
    const hash = await bcrypt.hash(password, 12);
    await connection.beginTransaction();
    try {
      for (const e of defaultData.employees)
        await connection.execute(
          "INSERT IGNORE INTO employees (id,name,department,manager_id,role,email,status,balance,password_hash) VALUES (?,?,?,?,?,?,?,?,?)",
          [
            e.id,
            e.name,
            e.department,
            e.manager_id || null,
            e.role,
            e.email,
            e.status,
            e.balance,
            hash,
          ],
        );
      for (const e of defaultData.employees.filter((employee) => employee.manager_id))
        await connection.execute(
          "UPDATE employees employee JOIN employees manager ON manager.id=? SET employee.manager_id=manager.id WHERE employee.id=? AND employee.manager_id IS NULL AND employee.department=manager.department AND manager.role='Manager' AND manager.status='Active'",
          [e.manager_id, e.id],
        );
      for (const h of defaultData.holidays)
        await connection.execute(
          "INSERT IGNORE INTO holidays (date,name) VALUES (?,?)",
          [h.date, h.name],
        );
      for (const a of defaultData.attendance)
        await connection.execute(
          "INSERT IGNORE INTO attendance (employee_id,date,status,checkIn,checkOut) VALUES (?,?,?,?,?)",
          [
            defaultData.employees.find((e) => e.name === a.employee).id,
            a.date,
            a.status,
            a.checkIn,
            a.checkOut,
          ],
        );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    }
  }
  if (process.env.ADMIN_PASSWORD) {
    await provisionAdmin(
      connection,
      process.env.ADMIN_EMAIL || "admin@company.com",
      process.env.ADMIN_PASSWORD,
    );
    console.log("Administrator account configured.");
  }
  console.log(
    `Database ${database} and tables are ready. Demo accounts ${process.env.SEED_DEMO === "true" ? "seeded (existing accounts unchanged)" : "not seeded"}.`,
  );
} finally {
  await connection.end();
  await pool.end();
}
