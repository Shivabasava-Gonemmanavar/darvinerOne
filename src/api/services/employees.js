import { api } from "../request.js";

export const employeeService = {
  employees: () => api("/employees"),
  saveEmployee: (body, id) =>
    api(`/employees${id ? `/${encodeURIComponent(id)}` : ""}`, {
      method: id ? "PUT" : "POST",
      body,
    }),
  deleteEmployee: (id) =>
    api(`/employees/${encodeURIComponent(id)}`, { method: "DELETE" }),
  resetEmployeePassword: (id, body) =>
    api(`/employees/${encodeURIComponent(id)}/reset-password`, {
      method: "POST",
      body,
    }),
};
