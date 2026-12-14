import { readFile, writeFile, access } from "node:fs/promises";
import dotenv from "dotenv";
try {
  await access(".env.demo");
  console.log(
    ".env.demo already exists; reusing it. No new cloud database was created.",
  );
  process.exit(0);
} catch {}
try {
  await access("demo-database.json");
  throw new Error(
    "A cloud instance has already been provisioned. Recover .env.demo from demo-database.json rather than creating another instance.",
  );
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const local = dotenv.parse(await readFile(".env", "utf8"));
if (!local.ADMIN_PASSWORD || local.ADMIN_PASSWORD.length < 12)
  throw new Error("Set ADMIN_PASSWORD in .env before provisioning");
const response = await fetch("https://zero.tidbapi.com/v1beta1/instances", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ tag: "darviner-one-demo" }),
  signal: AbortSignal.timeout(60000),
});
if (!response.ok)
  throw new Error(
    `Cloud database provisioning returned HTTP ${response.status}`,
  );
const data = await response.json();
// Persist the response immediately, before any parsing: never create a second instance after a partial failure.
await writeFile("demo-database.json", JSON.stringify(data, null, 2), {
  flag: "wx",
});
const instance = data.instance;
const connection = instance?.connection;
if (!connection?.host || !connection.username || !connection.password)
  throw new Error(
    "Unexpected provisioning response; saved privately in demo-database.json. Do not rerun provisioning.",
  );
let database = "darviner_one";
try {
  database = new URL(instance.connectionString).pathname.slice(1) || database;
} catch {}
const settings = {
  DB_HOST: connection.host,
  DB_PORT: String(connection.port || 4000),
  DB_USER: connection.username,
  DB_PASSWORD: connection.password,
  DB_NAME: database,
  DB_SSL: "true",
  DB_POOL_SIZE: "3",
  DB_CREATE_DATABASE: "true",
  ADMIN_EMAIL: local.ADMIN_EMAIL || "admin@company.com",
  ADMIN_PASSWORD: local.ADMIN_PASSWORD,
  SEED_DEMO: "true",
  SEED_PASSWORD: local.ADMIN_PASSWORD,
  APP_ORIGIN: "http://127.0.0.1:5173",
  NODE_ENV: "development",
};
await writeFile(
  ".env.demo",
  Object.entries(settings)
    .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
    .join("\n") + "\n",
  { flag: "wx" },
);
console.log(
  `Cloud demo database provisioned. Expires: ${instance.expiresAt || "within 30 days"}. Credentials saved to ignored .env.demo; claim details in ignored demo-database.json.`,
);
