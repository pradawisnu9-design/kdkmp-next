import assert from "node:assert/strict";
import test from "node:test";
import { checkRateLimit } from "./rate-limit.ts";

test("rate limit allows the configured number and resets after the window", () => {
  const key = `unit-${Math.random()}`;
  assert.equal(checkRateLimit(key, 2, 1000, 100).allowed, true);
  assert.equal(checkRateLimit(key, 2, 1000, 200).allowed, true);
  const blocked = checkRateLimit(key, 2, 1000, 300);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 1);
  assert.equal(checkRateLimit(key, 2, 1000, 1200).allowed, true);
});
