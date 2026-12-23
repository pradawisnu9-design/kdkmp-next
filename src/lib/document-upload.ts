export const DOCUMENT_STORAGE_BUCKET = "kdkmp-documents";
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

const allowedDocumentTypes: Record<string, { mimeType: string; label: string }> = {
  xls: { mimeType: "application/vnd.ms-excel", label: "Excel" },
  xlsx: { mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", label: "Excel" },
  doc: { mimeType: "application/msword", label: "Word" },
  docx: { mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", label: "Word" },
  ppt: { mimeType: "application/vnd.ms-powerpoint", label: "PowerPoint" },
  pptx: { mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation", label: "PowerPoint" },
  jpg: { mimeType: "image/jpeg", label: "Gambar" },
  jpeg: { mimeType: "image/jpeg", label: "Gambar" },
  png: { mimeType: "image/png", label: "Gambar" },
  gif: { mimeType: "image/gif", label: "Gambar" },
  webp: { mimeType: "image/webp", label: "Gambar" },
  bmp: { mimeType: "image/bmp", label: "Gambar" },
};

export function getAllowedDocumentFile(
  fileName: string,
  declaredMimeType: string,
  size: number,
): { extension: string; mimeType: string; label: string } | null {
  if (size <= 0 || size > MAX_DOCUMENT_BYTES) return null;

  const extension = fileName.split(".").pop()?.toLocaleLowerCase("en-US") ?? "";
  const documentType = allowedDocumentTypes[extension];
  if (!documentType || declaredMimeType.toLocaleLowerCase("en-US") !== documentType.mimeType) return null;

  return { extension, ...documentType };
}

export function isSafeDocumentLink(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}
