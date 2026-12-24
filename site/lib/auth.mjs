import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const COOKIE = "admin_session";
export const DAYS = 7;
const sha = (s) => createHash("sha256").update(s).digest();
const same = (a, b) => timingSafeEqual(sha(a), sha(b));

// كلمة المرور من متغير بيئة، ولا تُقبل القصيرة
export function password() {
  const p = globalThis.Netlify?.env.get("ADMIN_PASSWORD") ?? process.env.ADMIN_PASSWORD ?? "";
  return p.length >= 12 ? p : null;
}
const sign = (data, pw) => createHmac("sha256", sha("session:" + pw)).update(data).digest("base64url");

export const checkPassword = (given, pw) => typeof given === "string" && same(given, pw);

export function newSession(pw, now = Date.now()) {
  const data = `${now + DAYS * 864e5}.${randomBytes(12).toString("base64url")}`;
  return `${data}.${sign(data, pw)}`;
}
// تغيير كلمة المرور يُبطل كل الجلسات السابقة
export function validSession(token, pw, now = Date.now()) {
  const m = /^(\d+)\.([\w-]+)\.([\w-]+)$/.exec(token ?? "");
  return !!(pw && m && same(m[3], sign(`${m[1]}.${m[2]}`, pw)) && Number(m[1]) > now);
}
export const isAdmin = (context) => validSession(context.cookies.get(COOKIE), password());
// منع الطلبات القادمة من مواقع أخرى
export const sameOrigin = (req) => req.headers.get("origin") === new URL(req.url).origin;
