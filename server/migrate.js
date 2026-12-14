import mysql from "mysql2/promise";
import { connectionOptions, database, pool } from "./db.js";
import {
  ensureEmployeeManagerColumn,
  ensurePdfUploadTables,
  ensureTicketPriorityColumn,
} from "./migrations.js";

const connection = await mysql.createConnection(connectionOptions);
try {
  await connection.query(`USE \`${database}\``);
  await ensureTicketPriorityColumn(connection, database);
  await ensureEmployeeManagerColumn(connection, database);
  await ensurePdfUploadTables(connection);
  console.log("Database migrations are up to date.");
} finally {
  await connection.end();
  await pool.end();
}
