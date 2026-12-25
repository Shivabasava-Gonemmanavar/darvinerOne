export { api } from "./request.js";
export { services } from "./services/index.js";
export { uploadPdf, readPdf } from "./services/pdfUploads.js";

export function downloadData(data, name) {
  const [header, content] = data.split(",");
  const bytes = Uint8Array.from(atob(content), (character) =>
    character.charCodeAt(0),
  );
  const url = URL.createObjectURL(
    new Blob([bytes], {
      type: header.includes("application/pdf")
        ? "application/pdf"
        : "application/octet-stream",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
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
    ...records.map((row) =>
      columns.map((column) => cell(row[column])).join(","),
    ),
  ].join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
