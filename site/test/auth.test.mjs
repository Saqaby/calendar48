import test from "node:test";
import assert from "node:assert/strict";
import { checkPassword, newSession, validSession, password, sameOrigin } from "../lib/auth.mjs";
const pw = "a-long-test-password";
test("الجلسة", () => {
  const t = newSession(pw);
  assert.ok(validSession(t, pw));
  assert.ok(!validSession(t, "another-password-x"));
  assert.ok(!validSession(t, null));
  assert.ok(!validSession(t.replace(/^\d+/, (n) => Number(n) + 1e9), pw));
  assert.ok(!validSession(t, pw, Date.now() + 8 * 864e5));
  assert.ok(!validSession("", pw) && !validSession(undefined, pw));
});
test("كلمة المرور", () => {
  assert.ok(checkPassword(pw, pw) && !checkPassword("x", pw) && !checkPassword(undefined, pw));
  process.env.ADMIN_PASSWORD = "short"; assert.equal(password(), null);
  delete process.env.ADMIN_PASSWORD; assert.equal(password(), null);
});
test("المصدر", () => {
  assert.ok(sameOrigin(new Request("https://a.com/x", { headers: { origin: "https://a.com" } })));
  assert.ok(!sameOrigin(new Request("https://a.com/x", { headers: { origin: "https://b.com" } })));
  assert.ok(!sameOrigin(new Request("https://a.com/x")));
});
