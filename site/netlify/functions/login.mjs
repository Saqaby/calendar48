import { checkPassword, COOKIE, DAYS, newSession, password, sameOrigin } from "../../lib/auth.mjs";

export default async (req, context) => {
  if (!sameOrigin(req)) return Response.json({ error: "طلب مرفوض" }, { status: 403 });
  const pw = password();
  if (!pw) return Response.json({ error: "لم تُضبط كلمة المرور بعد. أضف المتغير ADMIN_PASSWORD في إعدادات Netlify (١٢ حرفًا فأكثر) ثم أعد النشر." }, { status: 503 });
  const body = await req.json().catch(() => ({}));
  if (!checkPassword(body.password, pw)) return Response.json({ error: "كلمة المرور غير صحيحة" }, { status: 401 });
  context.cookies.set({ name: COOKIE, value: newSession(pw), httpOnly: true, secure: new URL(req.url).protocol === "https:", sameSite: "Strict", path: "/", maxAge: DAYS * 86400 });
  return Response.json({ ok: true });
};

export const config = {
  path: "/api/login",
  method: "POST",
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 5 },
};
