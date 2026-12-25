import { api } from "../request.js";

export const attendanceService = {
  attendance: () => api("/attendance"),
  checkIn: () => api("/attendance/check-in", { method: "POST" }),
  checkOut: () => api("/attendance/check-out", { method: "POST" }),
};
