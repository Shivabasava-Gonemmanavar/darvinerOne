import { api } from "../request.js";

export const pdfUploadService = {
  startPdfUpload: (body) => api("/pdf-uploads", { method: "POST", body }),
  uploadPdfChunk: (id, body) =>
    api(`/pdf-uploads/${encodeURIComponent(id)}/chunks`, {
      method: "POST",
      body,
    }),
  completePdfUpload: (id) =>
    api(`/pdf-uploads/${encodeURIComponent(id)}/complete`, {
      method: "POST",
    }),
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
  const { uploadId } = await pdfUploadService.startPdfUpload({
    purpose,
    fileName: file.name,
    totalChunks: chunks.length,
  });
  for (const [index, chunk] of chunks.entries())
    await pdfUploadService.uploadPdfChunk(uploadId, { index, chunk });
  await pdfUploadService.completePdfUpload(uploadId);
  return uploadId;
}
