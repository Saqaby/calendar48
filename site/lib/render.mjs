import { marked } from "marked";
import { KINDS } from "./store.mjs";

const NAME = "سلمان الصقعبي";
const ROLE = "المدير التنفيذي · جمعية صقيل لتنمية الشباب";
const LEAD = "أكتب، وأبني أدوات عربية بسيطة: خدمات تنجز عملًا، وألعاب جماعية، وواجهات للشاشات. كلها هنا، مفتوحة للاستخدام.";
const LINKEDIN = "https://www.linkedin.com/in/%D8%B3%D9%84%D9%85%D8%A7%D9%86-%D8%A7%D9%84%D8%B5%D9%82%D8%B9%D8%A8%D9%8A-78a098159/";
const SUB = {
  library: "مقالات وملفات للقراءة والتنزيل.",
  services: "مواقع تفتحها وتستخدمها مباشرة من المتصفح.",
  games: "للقاءات والبرامج، تُدار من جهاز واحد وتُعرض للجميع.",
  screens: "واجهات عربية للأجهزة التي نستخدمها كل يوم.",
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ext = 'target="_blank" rel="noopener"';
const hijri = (d) => new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-arab", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Riyadh" }).format(new Date(d + "T12:00:00Z"));
const size = (n) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`);
const linkedin = (c) => `<a class="in" href="${LINKEDIN}" ${ext} aria-label="حساب ${NAME} في لينكدإن"><img src="/img/linkedin-${c}.svg" alt=""></a>`;
export const fileUrl = (x, which) => `/f/${x.id}/${which}/${encodeURIComponent(x[which].name)}?v=${x[which].id}`;

function page(title, desc, body, nav) {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta name="theme-color" content="#092239"><link rel="icon" type="image/svg+xml" href="/img/symbol-color.svg">
<link rel="stylesheet" href="/brand.css"><link rel="stylesheet" href="/site.css"></head><body>
<header class="top"><div class="wrap"><a class="logo" href="/"><img src="/img/lockup-horizontal-color.svg" alt="${NAME}"></a>${linkedin("blue")}
<nav aria-label="أقسام الموقع">${nav.map((k) => `<a href="/#${k}">${KINDS[k]}</a>`).join("")}</nav></div></header>
${body}
<footer class="foot"><div class="wrap"><img class="s" src="/img/symbol-negative.svg" alt=""><div><b>${NAME}${linkedin("white")}</b>
<a href="${LINKEDIN}" ${ext} dir="ltr">linkedin.com/in/سلمان-الصقعبي</a></div></div></footer></body></html>`;
}

function card(x, wide) {
  const src = typeof x.image === "string" ? x.image : x.image ? fileUrl(x, "image") : null;
  const img = src ? `<img src="${esc(src)}" width="960" height="600" alt="" loading="lazy">` : `<div class="noimg"><img src="/img/symbol-negative.svg" alt=""></div>`;
  const [href, label] = x.type === "article" ? [`/m/${x.id}`, "اقرأ المقال"] : x.type === "file" ? [fileUrl(x, "file"), "افتح الملف"] : [x.url, x.action || "افتح الرابط"];
  const note = x.type === "file" ? `<span class="meta" dir="ltr">${size(x.file.size)}</span>` : x.type === "article" ? `<span class="meta">${hijri(x.created)}</span>` : x.code ? `<a class="src" href="${esc(x.code)}" ${ext}>الشيفرة المصدرية</a>` : "";
  return `<div class="${wide ? "wide" : "card"}">${img}<div class="t"><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p>
<div class="acts"><a class="btn" href="${esc(href)}"${x.type === "article" ? "" : " " + ext}>${esc(label)}</a>${note}</div></div></div>`;
}

export const navOf = (items) => Object.keys(KINDS).filter((k) => items.some((x) => x.published && x.kind === k));

export function home(items) {
  const nav = navOf(items);
  const sections = nav.map((k) => {
    const xs = items.filter((x) => x.published && x.kind === k);
    return `<section id="${k}"><div class="wrap"><h2>${KINDS[k]}</h2><p class="sub">${SUB[k]}</p>${xs.length === 1 ? card(xs[0], true) : `<div class="list">${xs.map((x) => card(x)).join("")}</div>`}</div></section>`;
  });
  // أعمدة صاعدة من اليسار إلى اليمين
  const bars = nav.map((k) => `<a href="#${k}">${KINDS[k]}</a>`).reverse();
  if (bars.length < 4) bars.unshift(`<a href="${LINKEDIN}" ${ext}>لينكدإن</a>`);
  const start = nav[0] ? `<a class="btn" href="#${nav[0]}">تصفّح الموقع</a>` : "";
  return page(NAME, LEAD, `<div class="hero"><div class="wrap"><div class="say"><h1>${NAME}</h1><p class="role">${ROLE}</p><p class="lead">${LEAD}</p>
<div class="btns">${start}<a class="btn line" href="${LINKEDIN}" ${ext}>تواصل عبر لينكدإن</a></div></div><nav class="bars" aria-label="انتقال سريع">${bars.join("")}</nav></div></div><main>${sections.join("")}</main>`, nav);
}
export const article = (x, nav) => page(`${x.title} — ${NAME}`, x.text, `<main><article><h1>${esc(x.title)}</h1><p class="meta">${hijri(x.created)}</p>${marked.parse(x.body)}</article></main>`, nav);
export const missing = (nav = []) => page(`الصفحة غير موجودة — ${NAME}`, "", `<main><article><h1>الصفحة غير موجودة</h1><p>ربما حُذفت المادة أو تغيّر رابطها. <a href="/">العودة إلى الرئيسية</a></p></article></main>`, nav);
