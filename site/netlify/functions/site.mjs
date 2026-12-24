import { isAdmin } from "../../lib/auth.mjs";
import { article, home, missing, navOf } from "../../lib/render.mjs";
import { getItem, listItems, readFile } from "../../lib/store.mjs";

const INLINE = /^(application\/pdf|image\/(png|jpeg|webp|gif)|text\/(plain|html)|audio\/.+|video\/.+)$/;
const html = (s, status = 200) => new Response(s, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache", "x-content-type-options": "nosniff" } });

export default async (req, context) => {
  const { id, which } = context.params;
  if (!id) return new URL(req.url).pathname === "/" ? html(home(await listItems())) : html(missing(), 404);

  const x = await getItem(id);
  // المخفي لا يراه إلا صاحب اللوحة
  if (!x || (!x.published && !isAdmin(context))) return html(missing(), 404);

  if (!which) return x.type === "article" ? html(article(x, navOf(await listItems()))) : html(missing(), 404);

  const f = which === "file" || which === "image" ? x[which] : null;
  if (!f?.id) return html(missing(), 404);
  const headers = {
    "content-type": f.type.startsWith("text/") ? `${f.type}; charset=utf-8` : f.type,
    "content-disposition": `${INLINE.test(f.type) ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
    "cache-control": x.published ? "private, max-age=300" : "private, no-store",
    "x-content-type-options": "nosniff",
  };
  // ملفات HTML المرفوعة تعمل معزولة عن الموقع ولوحة التحكم
  if (f.type !== "application/pdf") headers["content-security-policy"] = "sandbox allow-scripts allow-forms allow-modals allow-popups allow-downloads";
  return new Response(readFile(f), { headers });
};

export const config = { path: ["/", "/m/:id", "/f/:id/:which/:name"], method: "GET" };
