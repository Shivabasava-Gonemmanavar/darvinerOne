export function databaseErrorMessage(code) {
  if (["ER_ACCESS_DENIED_ERROR", "ER_DBACCESS_DENIED_ERROR"].includes(code))
    return "MySQL access denied. Check DB_USER and DB_PASSWORD in .env, then restart the backend.";
  if (["ER_BAD_DB_ERROR", "ER_NO_SUCH_TABLE"].includes(code))
    return "The project database is not initialized. Run npm.cmd run db:setup, then restart the backend.";
  if (
    [
      "ECONNREFUSED",
      "ETIMEDOUT",
      "ENOTFOUND",
      "EHOSTUNREACH",
      "ECONNRESET",
      "EPIPE",
      "PROTOCOL_CONNECTION_LOST",
      "PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR",
      "ER_SERVER_SHUTDOWN",
    ].includes(code)
  )
    return "The database connection is unavailable. Check that the hosted database is active and that DB_HOST and DB_PORT are correct.";
  return null;
}
