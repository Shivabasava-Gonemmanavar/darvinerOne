import express from "express";
import { isAllowedOrigin } from "./requestOrigin.js";
import { databaseErrorMessage } from "./databaseErrors.js";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { pool, transaction } from "./db.js";
import {
  HttpError,
  requireThat,
  scope,
  canManage,
  employeeSchema,
  employeeUpdateSchema,
  passwordResetSchema,
  leaveSchema,
  pdfUploadChunkSchema,
  pdfUploadStartSchema,
  ticketSchema,
  pdf,
  date,
  month,
  workingDates,
  allocateLeave,
  indiaNow,
} from "./domain.js";
const hash = (value) => createHash("sha256").update(value).digest("hex");
const PDF_PREFIX = "data:application/pdf;base64,";
const PDF_CHUNK_SIZE = 3_000_000;
const fields =
  "e.id,e.name,e.department,e.manager_id,(SELECT m.name FROM employees m WHERE m.id=e.manager_id) manager_name,e.role,e.email,e.status,e.balance,e.phone,e.bloodGroup,e.address";
async function validateManagerAssignment(db, managerId, department, employeeId) {
  if (!managerId) return;
  const [[manager]] = await db.execute(
    "SELECT id,department,role,status FROM employees WHERE id=? FOR UPDATE",
    [managerId],
  );
  requireThat(
    manager &&
      manager.id !== employeeId &&
      manager.role === "Manager" &&
      manager.status === "Active" &&
      manager.department === department,
    400,
    "Choose an active manager from the employee's department",
  );
}
async function readPdfUpload(db, upload) {
  const [chunks] = await db.execute(
    "SELECT chunk_index,chunk_data FROM pdf_upload_chunks WHERE upload_id=? ORDER BY chunk_index",
    [upload.upload_id],
  );
  requireThat(chunks.length === upload.total_chunks, 400, "PDF upload is incomplete");
  requireThat(
    chunks.every((part, index) => part.chunk_index === index),
    400,
    "PDF upload is missing a chunk",
  );
  const data = PDF_PREFIX + chunks.map((part) => part.chunk_data).join("");
  return pdf.parse(data);
}
async function linkPdfUpload(db, uploadId, purpose, employeeId) {
  const [[upload]] = await db.execute(
    "SELECT * FROM pdf_uploads WHERE upload_id=? FOR UPDATE",
    [uploadId],
  );
  requireThat(
    upload &&
      upload.employee_id === employeeId &&
      upload.purpose === purpose &&
      upload.completed,
    400,
    "PDF upload was not found or is incomplete",
  );
  await db.execute("UPDATE pdf_uploads SET linked=TRUE WHERE upload_id=?", [uploadId]);
  return { uploadId, fileName: upload.file_name };
}
function sendPdfChunk(req, res, fileName, dataUrl) {
  const base64 = dataUrl.slice(PDF_PREFIX.length);
  if (req.query.chunk === undefined) return res.json({ fileName, data: dataUrl });
  const totalChunks = Math.ceil(base64.length / PDF_CHUNK_SIZE);
  if (req.query.chunk === "meta") return res.json({ fileName, totalChunks });
  const index = Number(req.query.chunk);
  requireThat(
    Number.isInteger(index) && index >= 0 && index < totalChunks,
    400,
    "Invalid PDF chunk",
  );
  res.json({
    fileName,
    chunk: base64.slice(index * PDF_CHUNK_SIZE, (index + 1) * PDF_CHUNK_SIZE),
    totalChunks,
  });
}
async function sendStoredPdfChunk(req, res, uploadId, fileName, legacyData) {
  if (!uploadId) return sendPdfChunk(req, res, fileName, legacyData);
  const [[upload]] = await pool.execute(
    "SELECT total_chunks FROM pdf_uploads WHERE upload_id=? AND completed=TRUE AND linked=TRUE",
    [uploadId],
  );
  requireThat(upload, 404, "Document not found");
  if (req.query.chunk === "meta") return res.json({ fileName, totalChunks: upload.total_chunks });
  if (req.query.chunk === undefined) {
    const [chunks] = await pool.execute(
      "SELECT chunk_data FROM pdf_upload_chunks WHERE upload_id=? ORDER BY chunk_index",
      [uploadId],
    );
    return res.json({ fileName, data: PDF_PREFIX + chunks.map((part) => part.chunk_data).join("") });
  }
  const index = Number(req.query.chunk);
  requireThat(Number.isInteger(index) && index >= 0 && index < upload.total_chunks, 400, "Invalid PDF chunk");
  const [[part]] = await pool.execute(
    "SELECT chunk_data FROM pdf_upload_chunks WHERE upload_id=? AND chunk_index=?",
    [uploadId, index],
  );
  requireThat(part, 404, "Document chunk not found");
  res.json({ fileName, chunk: part.chunk_data, totalChunks: upload.total_chunks });
}
const cookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 6 * 60 * 1000,
};
export const app = express();
app.disable("x-powered-by");
if (process.env.VERCEL === "1") app.set("trust proxy", 1);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: { "script-src": ["'self'"], "object-src": ["'none'"] },
    },
  }),
);
app.use(express.json({ limit: "8mb" }));
app.use(cookieParser());
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    if (!isAllowedOrigin(req.headers.origin))
      return next(new HttpError(403, "Request origin is not allowed"));
    if (req.headers["x-requested-with"] !== "DarvinerOne")
      return next(new HttpError(403, "Missing request header"));
  }
  next();
});
app.get("/api/health", async (req, res) => {
  await pool.query("SELECT 1");
  res.json({ status: "ok", database: "connected" });
});
app.post(
  "/api/auth/login",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
  async (req, res) => {
    const body = z
      .object({
        email: z.email().transform((v) => v.toLowerCase()),
        password: z.string().min(1).max(72),
      })
      .parse(req.body);
    const [rows] = await pool.execute(
      `SELECT ${fields},e.password_hash FROM employees e WHERE email=?`,
      [body.email],
    );
    const user = rows[0];
    requireThat(
      user &&
        (await bcrypt.compare(body.password, user.password_hash)) &&
        user.status === "Active",
      401,
      "Invalid email or password",
    );
    if (req.cookies.session)
      await pool.execute("DELETE FROM sessions WHERE token_hash=?", [
        hash(req.cookies.session),
      ]);
    await pool.execute(
      "DELETE FROM sessions WHERE expires_at <= UTC_TIMESTAMP()",
    );
    const token = randomBytes(32).toString("hex");
    await pool.execute(
      "INSERT INTO sessions(token_hash,employee_id,expires_at) VALUES (?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 6 MINUTE))",
      [hash(token), user.id],
    );
    delete user.password_hash;
    res.cookie("session", token, cookieOptions).json(user);
  },
);
app.post("/api/auth/logout", async (req, res) => {
  if (req.cookies.session)
    await pool.execute("DELETE FROM sessions WHERE token_hash=?", [
      hash(req.cookies.session),
    ]);
  res.clearCookie("session", cookieOptions).json({ ok: true });
});
app.use("/api", async (req, res, next) => {
  const token = req.cookies.session;
  requireThat(
    typeof token === "string" && token.length === 64,
    401,
    "Please sign in",
  );
  const [rows] = await pool.execute(
    `SELECT ${fields} FROM sessions s JOIN employees e ON e.id=s.employee_id WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP() AND e.status='Active'`,
    [hash(token)],
  );
  requireThat(rows[0], 401, "Session expired. Please sign in");
  req.user = rows[0];
  await pool.execute(
    "UPDATE sessions SET expires_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 6 MINUTE) WHERE token_hash=?",
    [hash(token)],
  );
  res.cookie("session", token, cookieOptions);
  next();
});
const admin = (req, res, next) => {
  requireThat(req.user.role === "Admin", 403, "Administrator access required");
  next();
};
app.get("/api/auth/me", (req, res) => res.json(req.user));
app.get("/api/employees", async (req, res) => {
  const s = scope(req.user);
  const [rows] = await pool.execute(
    `SELECT ${fields} FROM employees e WHERE ${s.sql} ORDER BY e.name`,
    s.values,
  );
  res.json(rows);
});
app.post("/api/employees", admin, async (req, res) => {
  const b = employeeSchema.parse(req.body);
  const password = await bcrypt.hash(b.password, 12);
  requireThat(
    b.role !== "Employee" || b.manager_id,
    400,
    "Select a manager for this employee",
  );
  await transaction(async (db) => {
    await validateManagerAssignment(db, b.manager_id, b.department, b.id);
    await db.execute(
      "INSERT INTO employees(id,name,department,manager_id,role,email,password_hash,balance,phone,bloodGroup,address,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
      [
        b.id,
        b.name,
        b.department,
        b.manager_id || null,
        b.role,
        b.email,
        password,
        b.balance,
        b.phone,
        b.bloodGroup,
        b.address,
        b.status,
      ],
    );
  });
  res.status(201).json({ id: b.id });
});
app.put("/api/employees/:id", async (req, res) => {
  const b = employeeUpdateSchema.parse(req.body);
  await transaction(async (db) => {
    const [rows] = await db.execute(
      "SELECT * FROM employees WHERE id=? FOR UPDATE",
      [req.params.id],
    );
    const target = rows[0];
    requireThat(target, 404, "Employee not found");
    requireThat(
      canManage(req.user, target),
      403,
      "You cannot edit this employee",
    );
    if (req.user.role !== "Admin")
      requireThat(
        b.role === target.role &&
          b.department === target.department &&
          b.status === target.status &&
          b.balance === Number(target.balance),
        403,
        "Only administrators can change access or leave balance",
      );
    requireThat(
      req.user.role === "Admin" || b.manager_id === undefined,
      403,
      "Only administrators can change an employee's manager",
    );
    const managerId =
      b.manager_id === undefined ? target.manager_id : b.manager_id || null;
    if (req.user.role === "Admin") {
      requireThat(
        b.role !== "Employee" || managerId,
        400,
        "Select a manager for this employee",
      );
      await validateManagerAssignment(db, managerId, b.department, target.id);
      if (
        target.role === "Manager" &&
        (b.role !== "Manager" ||
          b.department !== target.department ||
          (b.status !== target.status && b.status === "Inactive"))
      ) {
        const [[{ reportCount }]] = await db.execute(
          "SELECT COUNT(*) AS reportCount FROM employees WHERE manager_id=?",
          [target.id],
        );
        requireThat(
          Number(reportCount) === 0,
          409,
          "Reassign this manager's employees before changing their role, department, or status",
        );
      }
    }
    if (req.user.id === target.id)
      requireThat(
        b.role === target.role && b.status === "Active",
        400,
        "You cannot disable or change your own access",
      );
    await db.execute(
      "UPDATE employees SET name=?,department=?,manager_id=?,role=?,email=?,balance=?,phone=?,bloodGroup=?,address=?,status=? WHERE id=?",
      [
        b.name,
        b.department,
        managerId,
        b.role,
        b.email,
        b.balance,
        b.phone,
        b.bloodGroup,
        b.address,
        b.status,
        target.id,
      ],
    );
  });
  res.json({ ok: true });
});
app.post("/api/employees/:id/reset-password", admin, async (req, res) => {
  const { password } = passwordResetSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(password, 12);
  await transaction(async (db) => {
    const [[target]] = await db.execute(
      "SELECT id FROM employees WHERE id=? FOR UPDATE",
      [req.params.id],
    );
    requireThat(target, 404, "Employee not found");
    await db.execute("UPDATE employees SET password_hash=? WHERE id=?", [
      passwordHash,
      target.id,
    ]);
    await db.execute("DELETE FROM sessions WHERE employee_id=?", [target.id]);
  });
  res.json({ ok: true });
});
app.delete("/api/employees/:id", admin, async (req, res) => {
  requireThat(
    req.params.id !== req.user.id,
    400,
    "You cannot delete your own account",
  );
  const [result] = await pool.execute("DELETE FROM employees WHERE id=?", [
    req.params.id,
  ]);
  requireThat(result.affectedRows, 404, "Employee not found");
  res.json({ ok: true });
});
app.get("/api/holidays", async (req, res) => {
  const [rows] = await pool.query("SELECT * FROM holidays ORDER BY date");
  res.json(rows);
});
app.post("/api/holidays", admin, async (req, res) => {
  const b = z
    .object({ date, name: z.string().trim().min(1).max(120) })
    .parse(req.body);
  const [r] = await pool.execute(
    "INSERT INTO holidays(date,name) VALUES (?,?)",
    [b.date, b.name],
  );
  res.status(201).json({ id: r.insertId });
});
app.get("/api/attendance", async (req, res) => {
  const s = scope(req.user);
  const [rows] = await pool.execute(
    `SELECT a.*,e.name employee FROM attendance a JOIN employees e ON e.id=a.employee_id WHERE ${s.sql} ORDER BY a.date DESC,e.name`,
    s.values,
  );
  res.json(rows);
});
app.post("/api/pdf-uploads", async (req, res) => {
  const b = pdfUploadStartSchema.parse(req.body);
  requireThat(
    b.purpose !== "payslip" || req.user.role === "Admin",
    403,
    "Administrator access required",
  );
  await pool.execute(
    "DELETE FROM pdf_uploads WHERE linked=FALSE AND created_at < UTC_TIMESTAMP() - INTERVAL 2 HOUR",
  );
  const [[{ activeUploads }]] = await pool.execute(
    "SELECT COUNT(*) AS activeUploads FROM pdf_uploads WHERE employee_id=? AND linked=FALSE AND created_at >= UTC_TIMESTAMP() - INTERVAL 2 HOUR",
    [req.user.id],
  );
  requireThat(Number(activeUploads) < 5, 429, "Finish or retry an existing PDF upload first");
  const uploadId = randomUUID();
  await pool.execute(
    "INSERT INTO pdf_uploads(upload_id,employee_id,purpose,file_name,total_chunks) VALUES (?,?,?,?,?)",
    [uploadId, req.user.id, b.purpose, b.fileName, b.totalChunks],
  );
  res.status(201).json({ uploadId });
});
app.post("/api/pdf-uploads/:id/chunks", async (req, res) => {
  const b = pdfUploadChunkSchema.parse(req.body);
  const [[upload]] = await pool.execute(
    "SELECT total_chunks,completed FROM pdf_uploads WHERE upload_id=? AND employee_id=?",
    [req.params.id, req.user.id],
  );
  requireThat(upload && !upload.completed, 404, "PDF upload not found or already complete");
  requireThat(b.index < upload.total_chunks, 400, "Invalid PDF chunk number");
  requireThat(
    b.chunk.length % 4 === 0 &&
      (b.index === upload.total_chunks - 1 || !b.chunk.includes("=")),
    400,
    "Invalid PDF base64 chunk",
  );
  await pool.execute(
    "INSERT INTO pdf_upload_chunks(upload_id,chunk_index,chunk_data) VALUES (?,?,?) ON DUPLICATE KEY UPDATE chunk_data=VALUES(chunk_data)",
    [req.params.id, b.index, b.chunk],
  );
  res.json({ ok: true });
});
app.post("/api/pdf-uploads/:id/complete", async (req, res) => {
  await transaction(async (db) => {
    const [[upload]] = await db.execute(
      "SELECT * FROM pdf_uploads WHERE upload_id=? AND employee_id=? FOR UPDATE",
      [req.params.id, req.user.id],
    );
    requireThat(upload, 404, "PDF upload not found");
    if (upload.completed) return;
    const data = await readPdfUpload(db, upload);
    await db.execute("UPDATE pdf_uploads SET completed=TRUE WHERE upload_id=?", [
      req.params.id,
    ]);
  });
  res.json({ ok: true });
});
app.post("/api/attendance/check-in", async (req, res) => {
  const now = indiaNow();
  await pool.execute(
    "INSERT INTO attendance(employee_id,date,checkIn) VALUES (?,?,?)",
    [req.user.id, now.date, now.time],
  );
  res.status(201).json({ ok: true });
});
app.post("/api/attendance/check-out", async (req, res) => {
  const now = indiaNow();
  const [r] = await pool.execute(
    "UPDATE attendance SET checkOut=? WHERE employee_id=? AND date=? AND checkOut='--'",
    [now.time, req.user.id, now.date],
  );
  requireThat(
    r.affectedRows,
    409,
    "Check in first, or you have already checked out",
  );
  res.json({ ok: true });
});
app.get("/api/leaves", async (req, res) => {
  const s = scope(req.user);
  const [rows] = await pool.execute(
    `SELECT l.id,l.employee_id,l.type,l.\`from\`,l.\`to\`,l.days,l.paidDays,l.lopDays,l.status,l.reason,l.documentName,e.name employee FROM leaves l JOIN employees e ON e.id=l.employee_id WHERE ${s.sql} ORDER BY l.id DESC`,
    s.values,
  );
  res.json(rows);
});
app.get("/api/leaves/:id/document", async (req, res) => {
  const s = scope(req.user);
  const [rows] = await pool.execute(
    `SELECT l.documentName,l.documentData,l.document_upload_id FROM leaves l JOIN employees e ON e.id=l.employee_id WHERE l.id=? AND ${s.sql}`,
    [req.params.id, ...s.values],
  );
  requireThat(rows[0] && (rows[0].documentData || rows[0].document_upload_id), 404, "Document not found");
  await sendStoredPdfChunk(req, res, rows[0].document_upload_id, rows[0].documentName, rows[0].documentData);
});
app.post("/api/leaves", async (req, res) => {
  const b = leaveSchema.parse(req.body);
  await transaction(async (db) => {
    const [[employee]] = await db.execute(
      "SELECT * FROM employees WHERE id=? FOR UPDATE",
      [req.user.id],
    );
    const [holidays] = await db.query("SELECT date FROM holidays");
    const holidayDates = holidays.map((h) => h.date);
    const dates = workingDates(b.from, b.to, holidayDates);
    requireThat(
      ![0, 6].includes(new Date(b.from).getUTCDay()) &&
        ![0, 6].includes(new Date(b.to).getUTCDay()),
      400,
      "Leave cannot start or end on a weekend",
    );
    requireThat(dates.length > 0, 400, "Select at least one working day");
    requireThat(
      b.type !== "Sick Leave" ||
        dates.length <= 3 ||
        b.documentData ||
        b.documentUploadId,
      400,
      "Sick leave over 3 working days requires a PDF document",
    );
    requireThat(
      !(b.documentData && b.documentUploadId),
      400,
      "Provide the supporting PDF once",
    );
    const [overlap] = await db.execute(
      "SELECT id FROM leaves WHERE employee_id=? AND status IN ('Pending','Approved') AND `from`<=? AND `to`>=?",
      [employee.id, b.to, b.from],
    );
    requireThat(
      !overlap.length,
      409,
      "Leave dates overlap an existing request",
    );
    const [approved] = await db.execute(
      "SELECT `from`,`to` FROM leaves WHERE employee_id=? AND status='Approved'",
      [employee.id],
    );
    const allocation = allocateLeave(dates, approved, holidayDates);
    requireThat(
      allocation.paidDays <= employee.balance,
      400,
      "Insufficient leave balance",
    );
    const attachment = b.documentUploadId
      ? await linkPdfUpload(db, b.documentUploadId, "leave", employee.id)
      : { data: b.documentData, fileName: b.documentName };
    await db.execute(
      "INSERT INTO leaves(employee_id,type,`from`,`to`,days,paidDays,lopDays,reason,documentName,documentData,document_upload_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
      [
        employee.id,
        b.type,
        b.from,
        b.to,
        dates.length,
        allocation.paidDays,
        allocation.lopDays,
        b.reason,
        attachment.fileName,
        attachment.data || null,
        attachment.uploadId || null,
      ],
    );
  });
  res.status(201).json({ ok: true });
});
app.patch("/api/leaves/:id/decision", async (req, res) => {
  const { status } = z
    .object({ status: z.enum(["Approved", "Rejected"]) })
    .parse(req.body);
  await transaction(async (db) => {
    // All requests for one employee serialize on the employee row, including applications.
    const [[lookup]] = await db.execute(
      "SELECT employee_id FROM leaves WHERE id=?",
      [req.params.id],
    );
    requireThat(lookup, 404, "Leave not found");
    const [[employee]] = await db.execute(
      "SELECT * FROM employees WHERE id=? FOR UPDATE",
      [lookup.employee_id],
    );
    requireThat(
      employee && canManage(req.user, employee) && employee.id !== req.user.id,
      403,
      "You cannot decide this request",
    );
    const [[leave]] = await db.execute(
      "SELECT * FROM leaves WHERE id=? FOR UPDATE",
      [req.params.id],
    );
    requireThat(
      leave?.status === "Pending",
      409,
      "This request has already been decided",
    );
    if (status === "Approved") {
      const [h] = await db.query("SELECT date FROM holidays");
      const holidays = h.map((x) => x.date);
      const [approved] = await db.execute(
        "SELECT `from`,`to` FROM leaves WHERE employee_id=? AND status='Approved'",
        [employee.id],
      );
      const allocation = allocateLeave(
        workingDates(leave.from, leave.to, holidays),
        approved,
        holidays,
      );
      requireThat(
        allocation.paidDays <= employee.balance,
        409,
        "Insufficient current leave balance",
      );
      await db.execute("UPDATE employees SET balance=balance-? WHERE id=?", [
        allocation.paidDays,
        employee.id,
      ]);
      await db.execute("UPDATE leaves SET paidDays=?,lopDays=? WHERE id=?", [
        allocation.paidDays,
        allocation.lopDays,
        leave.id,
      ]);
    }
    await db.execute("UPDATE leaves SET status=? WHERE id=?", [
      status,
      leave.id,
    ]);
  });
  res.json({ ok: true });
});
app.get("/api/payslips", async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT p.id,p.employee_id,p.month,p.fileName,e.name employee FROM payslips p JOIN employees e ON e.id=p.employee_id ${req.user.role === "Admin" ? "" : "WHERE p.employee_id=?"} ORDER BY p.month DESC`,
    req.user.role === "Admin" ? [] : [req.user.id],
  );
  res.json(rows);
});
app.get("/api/payslips/:id", async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT * FROM payslips WHERE id=? ${req.user.role === "Admin" ? "" : "AND employee_id=?"}`,
    req.user.role === "Admin" ? [req.params.id] : [req.params.id, req.user.id],
  );
  requireThat(rows[0], 404, "Salary slip not found");
  await sendStoredPdfChunk(req, res, rows[0].document_upload_id, rows[0].fileName, rows[0].data);
});
app.post("/api/payslips", admin, async (req, res) => {
  const b = z
    .object({
      employee_id: z.string().min(1).max(32),
      month,
      fileName: z.string().min(1).max(255).optional(),
      data: pdf.optional(),
      uploadId: z.string().uuid().optional(),
    })
    .refine(
      (value) =>
        (Boolean(value.uploadId) && !value.data) ||
        (!value.uploadId && Boolean(value.data) && Boolean(value.fileName)),
      "Complete a PDF upload before saving the payslip",
    )
    .parse(req.body);
  await transaction(async (db) => {
    const attachment = b.uploadId
      ? await linkPdfUpload(db, b.uploadId, "payslip", req.user.id)
      : { fileName: b.fileName, data: b.data };
    await db.execute(
      "INSERT INTO payslips(employee_id,month,fileName,data,document_upload_id) VALUES (?,?,?,?,?)",
      [b.employee_id, b.month, attachment.fileName, attachment.data || "", attachment.uploadId || null],
    );
  });
  res.status(201).json({ ok: true });
});
app.get("/api/tickets", async (req, res) => {
  const s = scope(req.user);
  const [rows] = await pool.execute(
    `SELECT t.*,e.name employee FROM tickets t JOIN employees e ON e.id=t.employee_id WHERE ${s.sql} ORDER BY t.id DESC`,
    s.values,
  );
  res.json(rows);
});
app.post("/api/tickets", async (req, res) => {
  const b = ticketSchema.parse(req.body);
  await pool.execute(
    "INSERT INTO tickets(employee_id,subject,description,priority) VALUES (?,?,?,?)",
    [req.user.id, b.subject, b.description, b.priority],
  );
  res.status(201).json({ ok: true });
});
app.patch("/api/tickets/:id", async (req, res) => {
  const s = scope(req.user);
  requireThat(req.user.role !== "Employee", 403, "Manager access required");
  const { status } = z
    .object({ status: z.enum(["Open", "Resolved"]) })
    .parse(req.body);
  const [r] = await pool.execute(
    `UPDATE tickets t JOIN employees e ON e.id=t.employee_id SET t.status=? WHERE t.id=? AND ${s.sql}`,
    [status, req.params.id, ...s.values],
  );
  requireThat(r.affectedRows, 404, "Ticket not found");
  res.json({ ok: true });
});
app.get("/api/reports/:kind", async (req, res) => {
  requireThat(req.user.role !== "Employee", 403, "Manager access required");
  const m = month.parse(req.query.month);
  requireThat(
    ["attendance", "leaves"].includes(req.params.kind),
    404,
    "Report not found",
  );
  const s = scope(req.user);
  const leave = req.params.kind === "leaves";
  const [rows] = await pool.execute(
    `SELECT r.*,e.name employee,e.department FROM ${leave ? "leaves" : "attendance"} r JOIN employees e ON e.id=r.employee_id WHERE ${s.sql} AND ${leave ? "DATE_FORMAT(r.`from`,'%Y-%m')<=? AND DATE_FORMAT(r.`to`,'%Y-%m')>=?" : "DATE_FORMAT(r.date,'%Y-%m')=?"} ORDER BY e.name`,
    [...s.values, m, ...(leave ? [m] : [])],
  );
  // Documents are fetched only through their protected endpoint.
  res.json(rows.map(({ documentData, ...row }) => row));
});
app.use("/api", (req, res) =>
  res.status(404).json({ message: "API endpoint not found" }),
);
if (process.env.NODE_ENV === "production" && process.env.VERCEL !== "1") {
  const dist = fileURLToPath(new URL("../dist", import.meta.url));
  app.use(express.static(dist));
  app.get("/{*path}", (req, res) => res.sendFile(`${dist}/index.html`));
}
app.use((error, req, res, next) => {
  const databaseMessage = databaseErrorMessage(error.code);
  if (databaseMessage) {
    console.error(error.code);
    return res.status(503).json({
      message:
        process.env.NODE_ENV === "production"
          ? "The database is temporarily unavailable. Please contact your administrator."
          : databaseMessage,
    });
  }
  if (error instanceof z.ZodError)
    return res.status(400).json({
      message: error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; "),
    });
  if (error.code === "ER_DUP_ENTRY")
    return res
      .status(409)
      .json({ message: "A record with these details already exists" });
  if (error.code === "ER_NO_REFERENCED_ROW_2")
    return res.status(400).json({ message: "Employee does not exist" });
  if (error.status)
    return res.status(error.status).json({
      message:
        error.status === 413 ? "File or request is too large" : error.message,
    });
  console.error(error.code || error.message);
  res.status(500).json({
    message:
      "The server could not complete the request. Check database configuration and server logs.",
  });
});
