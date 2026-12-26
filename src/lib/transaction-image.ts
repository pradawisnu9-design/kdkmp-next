export const MAX_TRANSACTION_IMAGE_BYTES = 2 * 1024 * 1024;

export function getTransactionImageDetails(
  contentType: string,
  size: number,
): { extension: "jpg" | "png" | "webp" } | null {
  if (size <= 0 || size > MAX_TRANSACTION_IMAGE_BYTES) return null;

  switch (contentType.toLowerCase()) {
    case "image/jpeg":
      return { extension: "jpg" };
    case "image/png":
      return { extension: "png" };
    case "image/webp":
      return { extension: "webp" };
    default:
      return null;
  }
}

export function hasTransactionImageSignature(contentType: string, bytes: Uint8Array): boolean {
  const normalizedType = contentType.toLowerCase();
  if (normalizedType === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (normalizedType === "image/png") {
    return bytes.length >= 8 &&
      bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
      bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  }
  if (normalizedType === "image/webp") {
    return bytes.length >= 12 &&
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  }
  return false;
}
