export function isAllowedOrigin(origin, env = process.env) {
  if (!origin) return true; // Non-browser API clients still need the custom request header.
  const allowed = new Set(
    (env.APP_ORIGIN || "http://127.0.0.1:5173")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
  );
  // Vercel supplies these exact hostnames; never trust arbitrary forwarded hosts.
  for (const host of [env.VERCEL_URL, env.VERCEL_PROJECT_PRODUCTION_URL]) {
    if (host) allowed.add(`https://${host}`);
  }
  return allowed.has(origin);
}
