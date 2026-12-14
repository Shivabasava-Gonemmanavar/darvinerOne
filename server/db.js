import "dotenv/config";
import mysql from "mysql2/promise";
import { attachDatabasePool } from "@vercel/functions";
export const database = process.env.DB_NAME || "darviner_one";
if (!/^[a-zA-Z0-9_]+$/.test(database))
  throw new Error(
    "DB_NAME must contain only letters, numbers, and underscores",
  );
export const connectionOptions = {
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  dateStrings: true,
  decimalNumbers: true,
  connectTimeout: 10000,
  enableKeepAlive: true,
  ...(process.env.DB_SSL === "true"
    ? {
        ssl: {
          rejectUnauthorized: true,
          ...(process.env.DB_SSL_CA
            ? { ca: process.env.DB_SSL_CA.replace(/\\n/g, "\n") }
            : {}),
        },
      }
    : {}),
};
export const pool = mysql.createPool({
  ...connectionOptions,
  database,
  connectionLimit: Number(
    process.env.DB_POOL_SIZE || (process.env.VERCEL ? 3 : 10),
  ),
  maxIdle: Number(process.env.DB_POOL_SIZE || (process.env.VERCEL ? 3 : 10)),
  idleTimeout: 5000,
  queueLimit: 30,
});
if (process.env.VERCEL === "1") attachDatabasePool(pool.pool);
export async function transaction(fn) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await fn(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
