import { z } from "zod";
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export const requireThat = (condition, status, message) => {
  if (!condition) throw new HttpError(status, message);
};
const text = (max) => z.string().trim().min(1).max(max);
export const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (value) =>
      !Number.isNaN(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value,
    "Invalid calendar date",
  );
export const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const employeeSchema = z.object({
  id: text(32).regex(/^[A-Za-z0-9_-]+$/),
  name: text(120),
  department: text(100),
  manager_id: z.string().max(32).default(""),
  role: z.enum(["Employee", "Manager", "Admin"]),
  email: z
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(12).max(72),
  balance: z.coerce.number().min(0).max(9999).default(18),
  phone: z.string().max(32).default(""),
  bloodGroup: z.string().max(8).default(""),
  address: z.string().max(500).default(""),
  status: z.enum(["Active", "Inactive"]).default("Active"),
});
export const employeeUpdateSchema = employeeSchema.omit({
  id: true,
  password: true,
}).extend({ manager_id: z.string().max(32).optional() });
export const passwordResetSchema = z.object({
  password: z.string().min(12).max(72),
});
export const pdf = z
  .string()
  // Base64 adds roughly 4/3 overhead to a 5 MiB PDF.
  .max(7_000_000)
  .regex(
    /^data:application\/pdf;base64,JVBERi0[A-Za-z0-9+/=\r\n]*$/,
    "Upload a PDF file (maximum 5 MB)",
  );
export const leaveSchema = z.object({
  type: z.enum(["Paid Leave", "Sick Leave", "Casual Leave"]),
  from: date,
  to: date,
  reason: text(2000),
  documentName: z.string().max(255).default(""),
  documentData: z.union([pdf, z.literal("")]).default(""),
  documentUploadId: z.string().uuid().optional(),
});
export const pdfUploadStartSchema = z.object({
  purpose: z.enum(["leave", "payslip"]),
  fileName: text(255),
  totalChunks: z.coerce.number().int().min(1).max(3),
});
export const pdfUploadChunkSchema = z.object({
  index: z.coerce.number().int().min(0).max(2),
  chunk: z.string().min(4).max(3_000_000).regex(/^[A-Za-z0-9+/]*={0,2}$/),
});
export const ticketSchema = z.object({
  subject: text(200),
  description: text(2000),
  priority: z.enum(["Low", "Medium", "High", "Normal"]).default("Normal"),
});
export function scope(user, alias = "e") {
  if (user.role === "Admin") return { sql: "1=1", values: [] };
  if (user.role === "Manager")
    return { sql: `${alias}.department = ?`, values: [user.department] };
  return { sql: `${alias}.id = ?`, values: [user.id] };
}
export function canManage(user, target) {
  return (
    user.role === "Admin" ||
    (user.role === "Manager" &&
      target.department === user.department &&
      target.role === "Employee")
  );
}
export function workingDates(from, to, holidays = []) {
  date.parse(from);
  date.parse(to);
  requireThat(to >= from, 400, "End date must follow start date");
  requireThat(
    (Date.parse(to) - Date.parse(from)) / 86400000 <= 366,
    400,
    "Leave range must not exceed one year",
  );
  const dates = [];
  for (
    let day = new Date(from);
    day <= new Date(to);
    day.setUTCDate(day.getUTCDate() + 1)
  ) {
    const key = day.toISOString().slice(0, 10);
    if (![0, 6].includes(day.getUTCDay()) && !holidays.includes(key))
      dates.push(key);
  }
  return dates;
}
export function allocateLeave(dates, approved, holidays) {
  const usage = {};
  for (const leave of approved)
    for (const d of workingDates(leave.from, leave.to, holidays))
      usage[d.slice(0, 7)] = (usage[d.slice(0, 7)] || 0) + 1;
  let paidDays = 0;
  for (const d of dates) {
    const m = d.slice(0, 7);
    if ((usage[m] || 0) < 18) paidDays++;
    usage[m] = (usage[m] || 0) + 1;
  }
  return { paidDays, lopDays: dates.length - paidDays };
}
export function indiaNow() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}
