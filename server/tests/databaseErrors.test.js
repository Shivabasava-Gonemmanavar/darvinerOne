import test from "node:test";
import assert from "node:assert/strict";
import { databaseErrorMessage } from "../databaseErrors.js";
test("database errors give actionable setup guidance without credentials", () => {
  assert.match(databaseErrorMessage("ER_ACCESS_DENIED_ERROR"), /DB_PASSWORD/);
  assert.match(databaseErrorMessage("ER_BAD_DB_ERROR"), /db:setup/);
  assert.match(databaseErrorMessage("ER_NO_SUCH_TABLE"), /db:setup/);
  assert.match(databaseErrorMessage("ECONNREFUSED"), /service is running/);
  assert.equal(databaseErrorMessage("ER_DUP_ENTRY"), null);
});
