import { getStore } from "@netlify/blobs";
import seed from "./seed.json" with { type: "json" };

export const KINDS = { library: "مواد معرفية", services: "خدمات", games: "ألعاب", screens: "شاشات" };
export const PART = 4 * 1024 * 1024; // حد الطلب الواحد في Netlify نحو ٤٫٥ م.ب
export const MAX = 19 * 1024 * 1024; // حد الاستجابة المتدفقة ٢٠ م.ب
export const ID = /^[a-z0-9-]{1,40}$/;

const db = () => getStore({ name: "site", consistency: "strong" });

export async function getItem(id) {
  return ID.test(id ?? "") ? db().get(`items/${id}`, { type: "json" }) : null;
}
export async function listItems() {
  const s = db();
  if (!(await s.get("seeded"))) {
    await Promise.all(seed.map((x) => s.setJSON(`items/${x.id}`, x, { onlyIfNew: true })));
    await s.set("seeded", "1");
  }
  const { blobs } = await s.list({ prefix: "items/" });
  const all = await Promise.all(blobs.map((b) => s.get(b.key, { type: "json" })));
  return all.filter(Boolean).sort((a, b) => a.order - b.order);
}
export const putItem = (x) => db().setJSON(`items/${x.id}`, x);
export const delItem = (id) => db().delete(`items/${id}`);

export const putPart = (fid, n, buf) => db().set(`files/${fid}/${n}`, buf);
export const hasPart = async (fid, n) => (await db().getMetadata(`files/${fid}/${n}`)) !== null;
export async function delFile(fid) {
  const { blobs } = await db().list({ prefix: `files/${fid}/` });
  await Promise.all(blobs.map((b) => db().delete(b.key)));
}
export function readFile(f) {
  let n = 0;
  return new ReadableStream({
    async pull(c) {
      if (n >= f.parts) return c.close();
      const buf = await db().get(`files/${f.id}/${n++}`, { type: "arrayBuffer" });
      if (!buf) return c.error(new Error("جزء مفقود من الملف"));
      c.enqueue(new Uint8Array(buf));
    },
  });
}

class Bad extends Error {}
export { Bad };
const str = (v, max, name) => {
  v = typeof v === "string" ? v.trim() : "";
  if (v.length > max) throw new Bad(`«${name}» أطول من المسموح`);
  return v;
};
const link = (v, name) => {
  v = str(v, 2000, name);
  if (v && !/^https?:\/\/[^\s]+$/i.test(v)) throw new Bad(`«${name}» يجب أن يبدأ بـ https://`);
  return v;
};
async function file(f, max, name) {
  if (!f) return null;
  const parts = Math.ceil(f.size / PART);
  if (!ID.test(f.id ?? "") || !(f.size > 0) || f.size > max) throw new Bad(`بيانات «${name}» غير صالحة`);
  if (!(await hasPart(f.id, parts - 1))) throw new Bad(`لم يكتمل رفع «${name}»`);
  return { id: f.id, name: str(f.name, 200, name) || "file", type: /^[\w.+-]+\/[\w.+-]+$/.test(f.type) ? f.type : "application/octet-stream", size: f.size, parts };
}
export async function clean(id, b, old) {
  const x = {
    id,
    kind: b.kind in KINDS ? b.kind : null,
    type: ["file", "article", "link"].includes(b.type) ? b.type : null,
    title: str(b.title, 200, "العنوان"),
    text: str(b.text, 2000, "الوصف"),
    published: b.published === true,
    order: Number.isFinite(b.order) ? b.order : 0,
    created: old?.created ?? new Date().toISOString().slice(0, 10),
  };
  if (!x.kind || !x.type) throw new Bad("القسم أو النوع غير معروف");
  if (!x.title) throw new Bad("اكتب العنوان");
  x.image = typeof b.image === "string" ? (/^\/shots\/[a-z]+\.webp$/.test(b.image) ? b.image : null) : await file(b.image, 5 * 1024 * 1024, "الصورة");
  if (x.image?.type && !/^image\/(webp|png|jpeg)$/.test(x.image.type)) throw new Bad("الصورة يجب أن تكون PNG أو JPG أو WebP");
  if (x.type === "file" && !(x.file = await file(b.file, MAX, "الملف"))) throw new Bad("اختر ملفًا");
  if (x.type === "article" && !(x.body = str(b.body, 300000, "نص المقال"))) throw new Bad("اكتب نص المقال");
  if (x.type === "link") {
    if (!(x.url = link(b.url, "الرابط"))) throw new Bad("اكتب الرابط");
    x.action = str(b.action, 40, "نص الزر");
    x.code = link(b.code, "الشيفرة المصدرية");
  }
  return x;
}
