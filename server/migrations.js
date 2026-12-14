export async function ensureTicketPriorityColumn(connection, database) {
  const [[column]] = await connection.execute(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='tickets' AND COLUMN_NAME='priority'",
    [database],
  );
  if (!column)
    await connection.query(
      "ALTER TABLE tickets ADD COLUMN priority ENUM('Low','Medium','High','Normal') NOT NULL DEFAULT 'Normal' AFTER description",
    );
}

export async function ensureEmployeeManagerColumn(connection, database) {
  const [[column]] = await connection.execute(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='employees' AND COLUMN_NAME='manager_id'",
    [database],
  );
  if (!column)
    await connection.query(
      "ALTER TABLE employees ADD COLUMN manager_id VARCHAR(32) NULL AFTER department",
    );

  const [[foreignKey]] = await connection.execute(
    "SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND TABLE_NAME='employees' AND COLUMN_NAME='manager_id' AND REFERENCED_TABLE_NAME='employees'",
    [database],
  );
  if (!foreignKey)
    await connection.query(
      "ALTER TABLE employees ADD CONSTRAINT fk_employee_manager FOREIGN KEY (manager_id) REFERENCES employees(id) ON DELETE SET NULL",
    );
}

export async function ensurePdfUploadTables(connection) {
  await connection.query(`CREATE TABLE IF NOT EXISTS pdf_uploads (
    upload_id CHAR(36) PRIMARY KEY, employee_id VARCHAR(32) NOT NULL,
    purpose ENUM('leave','payslip') NOT NULL, file_name VARCHAR(255) NOT NULL,
    total_chunks TINYINT UNSIGNED NOT NULL, completed BOOLEAN NOT NULL DEFAULT FALSE,
    linked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    INDEX(created_at)
  ) ENGINE=InnoDB`);
  await connection.query(`CREATE TABLE IF NOT EXISTS pdf_upload_chunks (
    upload_id CHAR(36) NOT NULL, chunk_index TINYINT UNSIGNED NOT NULL,
    chunk_data MEDIUMTEXT NOT NULL, PRIMARY KEY(upload_id,chunk_index),
    FOREIGN KEY(upload_id) REFERENCES pdf_uploads(upload_id) ON DELETE CASCADE
  ) ENGINE=InnoDB`);
  for (const [table, column, definition] of [
    ["leaves", "document_upload_id", "CHAR(36) NULL"],
    ["payslips", "document_upload_id", "CHAR(36) NULL"],
    ["pdf_uploads", "linked", "BOOLEAN NOT NULL DEFAULT FALSE"],
  ]) {
    const [[exists]] = await connection.execute(
      "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?",
      [table, column],
    );
    if (!exists) await connection.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}
