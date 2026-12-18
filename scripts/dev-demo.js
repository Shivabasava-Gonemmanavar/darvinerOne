import { spawn } from "node:child_process";
const env = {
  ...process.env,
  PORT: "3002",
  APP_ORIGIN: "http://127.0.0.1:5175",
  API_PROXY_TARGET: "http://127.0.0.1:3002",
  NODE_ENV: "development",
};
const children = [
  spawn(process.execPath, ["--watch-path=server", "server/index.js"], {
    env,
    stdio: "inherit",
    windowsHide: true,
  }),
  spawn(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "--host",
      "127.0.0.1",
      "--port",
      "5175",
      "--strictPort",
    ],
    { env, stdio: "inherit", windowsHide: true },
  ),
];
let stopping = false;
const stop = () => {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
};
for (const child of children) child.on("exit", () => stop());
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
