import { api } from "../request.js";

export const payslipService = {
  payslips: () => api("/payslips"),
  uploadPayslip: (body) => api("/payslips", { method: "POST", body }),
};
