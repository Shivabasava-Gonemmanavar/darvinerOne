import { api } from "../request.js";

export const leaveService = {
  leaves: () => api("/leaves"),
  applyLeave: (body) => api("/leaves", { method: "POST", body }),
  decide: (id, status) =>
    api(`/leaves/${id}/decision`, { method: "PATCH", body: { status } }),
};
