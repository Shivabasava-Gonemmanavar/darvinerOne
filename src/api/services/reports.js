import { api } from "../request.js";

export const reportService = {
  report: (kind, month) =>
    api(`/reports/${kind}?month=${encodeURIComponent(month)}`),
};
