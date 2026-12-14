import test from "node:test";
import assert from "node:assert/strict";
import { isAllowedOrigin } from "../requestOrigin.js";
test("deployment origins allow only exact configured hosts", () => {
  const env = {
    APP_ORIGIN: "https://demo.example.com",
    VERCEL_URL: "branch-project.vercel.app",
    VERCEL_PROJECT_PRODUCTION_URL: "project.vercel.app",
  };
  assert.equal(isAllowedOrigin("https://demo.example.com", env), true);
  assert.equal(isAllowedOrigin("https://branch-project.vercel.app", env), true);
  assert.equal(isAllowedOrigin("https://project.vercel.app", env), true);
  assert.equal(isAllowedOrigin("https://unrelated.vercel.app", env), false);
  assert.equal(
    isAllowedOrigin("https://demo.example.com.attacker.test", env),
    false,
  );
  assert.equal(isAllowedOrigin(undefined, env), true);
});
