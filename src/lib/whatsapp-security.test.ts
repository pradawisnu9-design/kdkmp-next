import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { isValidWebhookChallenge, verifyWhatsAppSignature } from "./whatsapp-security.ts";

test("webhook verification only accepts the configured subscription token", () => {
  assert.equal(isValidWebhookChallenge("subscribe", "verify-me", "verify-me"), true);
  assert.equal(isValidWebhookChallenge("subscribe", "wrong", "verify-me"), false);
  assert.equal(isValidWebhookChallenge("unsubscribe", "verify-me", "verify-me"), false);
  assert.equal(isValidWebhookChallenge("subscribe", "verify-me", undefined), false);
});

test("webhook signatures are checked against the exact raw body and secret", () => {
  const body = '{"entry":[{"changes":[]}]}';
  const secret = "local-test-secret";
  const signature = `sha256=${createHmac("sha256", secret).update(body, "utf8").digest("hex")}`;

  assert.equal(verifyWhatsAppSignature(body, signature, secret), true);
  assert.equal(verifyWhatsAppSignature(`${body} `, signature, secret), false);
  assert.equal(verifyWhatsAppSignature(body, `sha256=${"0".repeat(64)}`, secret), false);
  assert.equal(verifyWhatsAppSignature(body, signature, ""), false);
});
