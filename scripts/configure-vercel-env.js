import { readFile, readdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { spawn } from "node:child_process";
import dotenv from "dotenv";

const expectedProject = process.argv[2];
const expectedTeam = process.argv[3];
if (!expectedProject || !expectedTeam)
  throw new Error("Provide the verified Vercel project ID and team ID");
const link = JSON.parse(await readFile(".vercel/project.json", "utf8"));
if (link.projectId !== expectedProject || link.orgId !== expectedTeam)
  throw new Error(
    "Linked project does not match the intended deployment target",
  );
let cli;
for (const entry of await readdir(".npm-cache/_npx", { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const file = resolve(
    ".npm-cache/_npx",
    entry.name,
    "node_modules/vercel/package.json",
  );
  try {
    const pkg = JSON.parse(await readFile(file, "utf8"));
    if (pkg.version === "65.15.0") {
      cli = resolve(dirname(file), pkg.bin.vercel);
      break;
    }
  } catch {}
}
if (!cli)
  throw new Error(
    "Run npm exec --yes --package=vercel@65.15.0 --cache .npm-cache -- vercel whoami first",
  );
const settings = dotenv.parse(await readFile(".env.vercel", "utf8"));
const allowedKeys = [
  "DB_HOST",
  "DB_PORT",
  "DB_USER",
  "DB_PASSWORD",
  "DB_NAME",
  "DB_SSL",
  "DB_POOL_SIZE",
  "DB_SSL_CA",
];
for (const key of allowedKeys) {
  if (!settings[key]) continue;
  await new Promise((resolveRun, reject) => {
    const child = spawn(
      process.execPath,
      [
        cli,
        "env",
        "add",
        key,
        "--environment",
        "production",
        "--project",
        expectedProject,
        "--scope",
        expectedTeam,
        "--type",
        "secret",
        "--force",
        "--yes",
      ],
      { stdio: ["pipe", "pipe", "pipe"], windowsHide: true },
    );
    // No credentials in argv, logs, or generated source files.
    child.stdout.resume();
    child.stderr.resume();
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0
        ? resolveRun()
        : reject(
            new Error(
              `Vercel rejected ${key} (exit ${code}); inspect project permissions`,
            ),
          ),
    );
    child.stdin.end(settings[key]);
  });
  console.log(`Configured ${key} for the verified production project`);
}
