import { api } from "../request.js";

export const holidayService = {
  holidays: () => api("/holidays"),
  addHoliday: (body) => api("/holidays", { method: "POST", body }),
};
