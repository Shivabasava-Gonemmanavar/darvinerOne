import { api } from "../request.js";

export const ticketService = {
  tickets: () => api("/tickets"),
  addTicket: (body) => api("/tickets", { method: "POST", body }),
  resolveTicket: (id, status) =>
    api(`/tickets/${id}`, { method: "PATCH", body: { status } }),
};
