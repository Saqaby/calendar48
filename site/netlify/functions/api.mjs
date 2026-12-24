import { COOKIE, isAdmin, sameOrigin } from "../../lib/auth.mjs";
import { Bad, clean, delFile, delItem, getItem, ID, listItems, MAX, PART, putItem, putPart } from "../../lib/store.mjs";

const json = (x, status = 200) => Response.json(x, { status, headers: { "cache-control": "no-store" } });
const files = (x) => [x?.file?.id, x?.image?.id].filter(Boolean);

export default async (req, context) => {
  if (!isAdmin(context)) return json({ error: "سجّل الدخول" }, 401);
  if (req.method !== "GET" && !sameOrigin(req)) return json({ error: "طلب مرفوض" }, 403);
  const { what, id, n } = context.params;
  const route = `${req.method} ${what}`;
  try {
    if (route === "POST logout") {
      context.cookies.delete({ name: COOKIE, path: "/" });
      return json({ ok: true });
    }
    if (route === "GET items" && !id) return json({ items: await listItems() });
    if (!ID.test(id ?? "")) return json({ error: "غير موجود" }, 404);

    if (route === "PUT items") {
      const old = await getItem(id);
      const x = await clean(id, await req.json(), old);
      await putItem(x);
      const keep = files(x);
      await Promise.all(files(old).filter((f) => !keep.includes(f)).map(delFile));
      return json({ item: x });
    }
    if (route === "DELETE items") {
      const old = await getItem(id);
      await delItem(id);
      await Promise.all(files(old).map(delFile));
      return json({ ok: true });
    }
    if (route === "PUT upload") {
      if (!/^\d$/.test(n ?? "") || n * PART >= MAX) return json({ error: "الملف أكبر من المسموح" }, 413);
      const buf = await req.arrayBuffer();
      if (!buf.byteLength || buf.byteLength > PART) return json({ error: "جزء غير صالح" }, 400);
      await putPart(id, n, buf);
      return json({ ok: true });
    }
    // حذف رفعٍ أُلغي قبل الحفظ، ولا يمس ملفًا مستخدمًا
    if (route === "DELETE upload") {
      if (!(await listItems()).some((x) => files(x).includes(id))) await delFile(id);
      return json({ ok: true });
    }
    return json({ error: "غير موجود" }, 404);
  } catch (e) {
    if (e instanceof Bad) return json({ error: e.message }, 400);
    console.error(e);
    return json({ error: "تعذّر تنفيذ الطلب، حاول مرة أخرى" }, 500);
  }
};

export const config = { path: ["/api/:what", "/api/:what/:id", "/api/:what/:id/:n"], excludedPath: "/api/login" };
