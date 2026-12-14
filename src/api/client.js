export async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    credentials: "same-origin",
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-Requested-With": "DarvinerOne",
      ...options.headers,
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const data = await response.json().catch(() => ({
    message:
      "The API is unavailable. Start the backend and check its configuration.",
  }));
  if (!response.ok) {
    const error = new Error(data.message || "Request failed");
    error.status = response.status;
    throw error;
  }
  return data;
}
export const services = {
  login: (body) => api("/auth/login", { method: "POST", body }),
  logout: () => api("/auth/logout", { method: "POST" }),
  me: () => api("/auth/me"),
  employees: () => api("/employees"),
  attendance: () => api("/attendance"),
  leaves: () => api("/leaves"),
  holidays: () => api("/holidays"),
  payslips: () => api("/payslips"),
  tickets: () => api("/tickets"),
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
  checkIn: () => api("/attendance/check-in", { method: "POST" }),
  checkOut: () => api("/attendance/check-out", { method: "POST" }),
  applyLeave: (body) => api("/leaves", { method: "POST", body }),
  decide: (id, status) =>
    api(`/leaves/${id}/decision`, { method: "PATCH", body: { status } }),
  addHoliday: (body) => api("/holidays", { method: "POST", body }),
  uploadPayslip: (body) => api("/payslips", { method: "POST", body }),
  startPdfUpload: (body) => api("/pdf-uploads", { method: "POST", body }),
  uploadPdfChunk: (id, body) =>
    api(`/pdf-uploads/${encodeURIComponent(id)}/chunks`, {
      method: "POST",
      body,
    }),
  completePdfUpload: (id) =>
    api(`/pdf-uploads/${encodeURIComponent(id)}/complete`, { method: "POST" }),
  addTicket: (body) => api("/tickets", { method: "POST", body }),
  resolveTicket: (id, status) =>
    api(`/tickets/${id}`, { method: "PATCH", body: { status } }),
  report: (kind, month) =>
    api(`/reports/${kind}?month=${encodeURIComponent(month)}`),
};
export function readPdf(file) {
  if (!file || file.size > 5 * 1024 * 1024 || file.type !== "application/pdf")
    return Promise.reject(new Error("Choose a PDF file no larger than 5 MB"));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}
export async function uploadPdf(file, purpose) {
  const dataUrl = await readPdf(file);
  const encoded = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const chunkSize = 3_000_000;
  const chunks = [];
  for (let offset = 0; offset < encoded.length; offset += chunkSize)
    chunks.push(encoded.slice(offset, offset + chunkSize));
  const { uploadId } = await services.startPdfUpload({
    purpose,
    fileName: file.name,
    totalChunks: chunks.length,
  });
  for (const [index, chunk] of chunks.entries())
    await services.uploadPdfChunk(uploadId, { index, chunk });
  await services.completePdfUpload(uploadId);
  return uploadId;
}
export function downloadData(data, name) {
  const [header, content] = data.split(",");
  const bytes = Uint8Array.from(atob(content), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(
    new Blob([bytes], {
      type: header.includes("application/pdf")
        ? "application/pdf"
        : "application/octet-stream",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function downloadCsv(records, name) {
  const columns = [...new Set(records.flatMap(Object.keys))];
  const cell = (value) =>
    '"' +
    String(value ?? "")
      .replace(/^[=+@\-\t\r]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  const csv = [
    columns.map(cell).join(","),
    ...records.map((row) => columns.map((c) => cell(row[c])).join(",")),
  ].join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
