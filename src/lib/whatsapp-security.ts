import { createHmac, timingSafeEqual } from "node:crypto";

export function isValidWebhookChallenge(
  mode: string | null,
  token: string | null,
  expectedToken: string | undefined,
): token is string {
  if (mode !== "subscribe" || !token || !expectedToken) return false;
  const provided = Buffer.from(token, "utf8");
  const expected = Buffer.from(expectedToken, "utf8");
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

export function verifyWhatsAppSignature(
  rawBody: string,
  signature: string,
  appSecret: string,
): boolean {
  if (!appSecret || !/^sha256=[a-f0-9]{64}$/iu.test(signature)) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest();
  const provided = Buffer.from(signature.slice("sha256=".length), "hex");
  return expected.length === provided.length && timingSafeEqual(expected, provided);
}
