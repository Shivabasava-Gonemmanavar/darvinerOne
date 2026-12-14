import { readFile, writeFile } from "node:fs/promises";
import dotenv from "dotenv";
const source = dotenv.parse(await readFile(".env.demo", "utf8"));
if (!source.DB_HOST || ["127.0.0.1", "localhost"].includes(source.DB_HOST))
  throw new Error("A hosted database is required for Vercel");
const keys = [
  "DB_HOST",
  "DB_PORT",
  "DB_USER",
  "DB_PASSWORD",
  "DB_NAME",
  "DB_SSL",
  "DB_POOL_SIZE",
  "DB_SSL_CA",
];
const values = keys
  .filter((key) => source[key])
  .map((key) => `${key}=${JSON.stringify(source[key])}`);
await writeFile(".env.vercel", values.join("\n") + "\n");
console.log(
  "Created ignored .env.vercel for Vercel environment import. Contains database secrets; do not commit or share it. Setup-only admin credentials are excluded.",
);
