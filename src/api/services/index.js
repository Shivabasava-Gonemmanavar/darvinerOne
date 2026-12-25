import { authService } from "./auth.js";
import { employeeService } from "./employees.js";
import { attendanceService } from "./attendance.js";
import { leaveService } from "./leave.js";
import { holidayService } from "./holidays.js";
import { payslipService } from "./payslips.js";
import { ticketService } from "./tickets.js";
import { reportService } from "./reports.js";
import { pdfUploadService } from "./pdfUploads.js";

export const services = {
  ...authService,
  ...employeeService,
  ...attendanceService,
  ...leaveService,
  ...holidayService,
  ...payslipService,
  ...ticketService,
  ...reportService,
  ...pdfUploadService,
};
