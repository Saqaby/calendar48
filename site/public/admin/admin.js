{
const KINDS = { library: "مواد معرفية", services: "خدمات", games: "ألعاب", screens: "شاشات" };
const PART = 4 * 1024 * 1024, MAX = 19 * 1024 * 1024;
const $ = (id) => document.getElementById(id);
const newId = () => crypto.randomUUID();
let items = [], cur = null, fresh = [], doomed = null;

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const toast = (t) => { $("toast").textContent = t; $("toast").hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => ($("toast").hidden = true), 3500); };
const fail = (box, e) => (box.querySelector(".err").textContent = e?.message ?? "");

async function api(method, path, body) {
  let r;
  try {
    r = await fetch("/api/" + path, { method, body: body instanceof Blob || body === undefined ? body : JSON.stringify(body) });
  } catch { throw new Error("تعذّر الاتصال. تحقق من الإنترنت ثم حاول مرة أخرى"); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== "login") { show(false); throw new Error("انتهت الجلسة. سجّل الدخول من جديد"); }
  if (r.status === 429) throw new Error("محاولات كثيرة. انتظر دقيقة ثم حاول");
  if (!r.ok) throw new Error(j.error || "تعذّر تنفيذ الطلب");
  return j;
}

async function upload(file, name = file.name) {
  if (!file.size) throw new Error(`«${name}» ملف فارغ`);
  if (file.size > MAX) throw new Error(`«${name}» أكبر من ١٩ ميجابايت. ارفعه إلى Drive أو يوتيوب وأضف رابطه`);
  const id = newId(), parts = Math.ceil(file.size / PART);
  fresh.push(id);
  for (let i = 0; i < parts; i++) {
    $("up").textContent = `جارٍ رفع «${name}»… ${Math.round((i / parts) * 100)}٪`;
    await api("PUT", `upload/${id}/${i}`, file.slice(i * PART, (i + 1) * PART, "application/octet-stream"));
  }
  $("up").textContent = "";
  return { id, name, type: file.type || "application/octet-stream", size: file.size };
}
// تصغير الغلاف في المتصفح قبل رفعه
async function cover(file) {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw new Error("تعذّرت قراءة الصورة. جرّب PNG أو JPG"); }
  const k = Math.min(1, 1280 / bmp.width), c = el("canvas", { width: Math.max(1, bmp.width * k), height: Math.max(1, bmp.height * k) });
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  const b = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));
  return upload(b, "cover.jpg");
}
const discard = (keep = []) => { fresh.filter((f) => !keep.includes(f)).forEach((f) => api("DELETE", "upload/" + f).catch(() => {})); fresh = []; };
const imgSrc = (x) => typeof x.image === "string" ? x.image : x.image ? `/f/${x.id}/image/${encodeURIComponent(x.image.name)}?v=${x.image.id}` : null;
const first = () => Math.min(0, ...items.map((x) => x.order)) - 1;

function show(on) { $("login").hidden = on; $("panel").hidden = !on; $("logout").hidden = !on; if (!on) { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); $("pw").focus(); } }
async function load() { items = (await api("GET", "items")).items; show(true); draw(); }

function draw() {
  const q = $("q").value.trim(), fk = $("fk").value, box = $("list"); box.replaceChildren();
  for (const [k, name] of Object.entries(KINDS)) {
    const all = items.filter((x) => x.kind === k), xs = all.filter((x) => (!fk || fk === k) && (!q || (x.title + " " + x.text).includes(q)));
    if (!xs.length) continue;
    box.append(el("h2", { className: "g", textContent: name }));
    for (const x of xs) {
      const src = imgSrc(x), i = all.indexOf(x);
      const mv = (d, t, sym) => el("button", { className: "b mv", textContent: sym, title: t, ariaLabel: `${t}: ${x.title}`, disabled: !all[i + d], onclick: () => move(x, all[i + d]) });
      const t = el("b", { textContent: x.title }), head = el("div", {}, t);
      if (!x.published) head.append(el("span", { className: "st", textContent: "مخفي" }));
      box.append(el("div", { className: "it" }, src ? el("img", { src, alt: "" }) : el("div", { className: "ph", textContent: { file: "ملف", article: "مقال", link: "رابط" }[x.type] }),
        el("div", {}, head, el("p", { textContent: x.text || "بلا وصف" })),
        el("div", { className: "row" }, mv(-1, "نقل لأعلى", "↑"), mv(1, "نقل لأسفل", "↓"), el("button", { className: "b", textContent: "تعديل", onclick: () => edit(x) }), el("button", { className: "b", textContent: "حذف", onclick: () => askDel(x) }))));
    }
  }
  if (!box.children.length) box.append(el("p", { className: "hint", textContent: items.length ? "لا نتائج لهذا البحث." : "لا توجد مواد بعد. ابدأ برفع ملف." }));
}
async function store(x) { const { item } = await api("PUT", "items/" + x.id, x); items = items.filter((y) => y.id !== x.id).concat(item).sort((a, b) => a.order - b.order); draw(); return item; }
async function move(a, b) { try { const o = a.order; await store({ ...a, order: b.order }); await store({ ...b, order: o }); } catch (e) { toast(e.message); load().catch(() => {}); } }

function edit(x, isNew) {
  cur = structuredClone(x); fail($("f"));
  $("edt").textContent = (isNew ? "إضافة " : "تعديل ") + { file: "ملف", article: "مقال", link: "رابط" }[x.type];
  for (const k of ["title", "text", "body", "url", "action", "code", "kind"]) $(k).value = x[k] ?? "";
  $("published").checked = x.published;
  document.querySelectorAll("[data-t]").forEach((d) => (d.hidden = d.dataset.t !== x.type));
  $("fname").textContent = x.file?.name ?? ""; cov(imgSrc(x)); $("ed").showModal(); $("title").focus();
}
const cov = (src) => { $("cov").hidden = $("cdel").hidden = !src; if (src) $("cov").src = src; };
const busy = async (box, fn) => { const bs = box.querySelectorAll("button"); fail(box); bs.forEach((b) => (b.disabled = true)); try { await fn(); } catch (e) { $("up").textContent = ""; fail(box, e); } finally { bs.forEach((b) => (b.disabled = false)); } };
function closeEd() { $("ed").close(); discard(); }

const blank = (type) => ({ id: newId(), type, kind: type === "link" ? "services" : "library", title: "", text: "", published: true, order: first(), image: null });
async function addFiles(list) {
  const fs = [...list]; if (!fs.length) return;
  const errs = []; let done = 0;
  for (const f of fs) {
    try {
      fresh = [];
      const x = { ...blank("file"), file: await upload(f), title: f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 200) };
      if (fs.length === 1) { edit(x, true); return; }
      await store({ ...x, published: false }); fresh = []; done++;
    } catch (e) { errs.push(e.message); discard(); }
  }
  $("up").textContent = errs.join(" · ");
  if (done) toast(`رُفع ${done}، وهي مخفية حتى تراجع وصفها وتُظهرها`);
}

function askDel(x) { doomed = x; fail($("del")); $("delt").textContent = `ستُحذف «${x.title}» وملفاتها، ولا يمكن استرجاعها.`; $("delhide").hidden = !x.published; $("del").showModal(); $("delno").focus(); }

$("login").onsubmit = (e) => { e.preventDefault(); busy($("login"), async () => { await api("POST", "login", { password: $("pw").value }); $("pw").value = ""; await load(); }); };
$("logout").onclick = async () => { await api("POST", "logout").catch(() => {}); items = []; show(false); };
$("pick").onclick = () => $("files").click();
$("files").onchange = async (e) => { const fs = [...e.target.files]; e.target.value = ""; await addFiles(fs); };
document.querySelectorAll("[data-new]").forEach((b) => (b.onclick = () => edit(blank(b.dataset.new), true)));
for (const t of ["dragover", "drop"]) addEventListener(t, (e) => e.preventDefault());
$("drop").ondragover = () => $("drop").classList.add("on"); $("drop").ondragleave = () => $("drop").classList.remove("on");
$("drop").ondrop = (e) => { $("drop").classList.remove("on"); addFiles(e.dataTransfer.files); };
$("q").oninput = $("fk").onchange = draw;
$("fbtn").onclick = () => $("fin").click(); $("cbtn").onclick = () => $("cin").click();
$("fin").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) busy($("f"), async () => { cur.file = await upload(f); $("fname").textContent = f.name; }); };
$("cin").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) busy($("f"), async () => { cur.image = await cover(f); cov(URL.createObjectURL(f)); }); };
$("cdel").onclick = () => { cur.image = null; cov(null); };
$("f").onsubmit = (e) => { e.preventDefault(); busy($("f"), async () => {
  for (const k of ["title", "text", "body", "url", "action", "code", "kind"]) cur[k] = $(k).value;
  cur.published = $("published").checked;
  await store(cur); discard([cur.file?.id, cur.image?.id]); $("ed").close(); toast("حُفظ، والتعديل ظاهر في الموقع الآن");
}); };
$("cancel").onclick = closeEd; $("ed").oncancel = (e) => { e.preventDefault(); if (!$("save").disabled) closeEd(); };
$("delno").onclick = () => $("del").close();
$("delyes").onclick = () => busy($("del"), async () => { await api("DELETE", "items/" + doomed.id); items = items.filter((x) => x.id !== doomed.id); draw(); $("del").close(); toast("حُذفت المادة"); });
$("delhide").onclick = () => busy($("del"), async () => { await store({ ...doomed, published: false }); $("del").close(); toast("أُخفيت عن الزوار"); });
for (const [k, n] of Object.entries(KINDS)) { $("kind").append(new Option(n, k)); $("fk").append(new Option(n, k)); }
load().catch((e) => { show(false); if (!/الجلسة/.test(e.message)) fail($("login"), e); });
}
