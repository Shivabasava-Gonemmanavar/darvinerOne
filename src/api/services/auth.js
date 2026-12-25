import { api } from "../request.js";

export const authService = {
  login: (body) => api("/auth/login", { method: "POST", body }),
  logout: () => api("/auth/logout", { method: "POST" }),
  me: () => api("/auth/me"),
};
