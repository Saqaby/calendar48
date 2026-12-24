#!/usr/bin/env python3
"""يبني الموقع الشخصي: projects.json + content/articles/*.md  ->  site/public
التشغيل: pip install markdown && python3 site/build.py
"""
import html, json, re, shutil
from pathlib import Path

import markdown

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "public"
NAME = "سلمان الصقعبي"
ROLE = "المدير التنفيذي · جمعية صقيل لتنمية الشباب"
LEAD = "أكتب، وأبني أدوات عربية بسيطة: خدمات تنجز عملًا، وألعاب جماعية، وواجهات للشاشات. كلها هنا، مفتوحة للاستخدام."
LINKEDIN = "https://www.linkedin.com/in/%D8%B3%D9%84%D9%85%D8%A7%D9%86-%D8%A7%D9%84%D8%B5%D9%82%D8%B9%D8%A8%D9%8A-78a098159/"
esc = html.escape

# المفتاح في projects.json: (المعرّف، العنوان، الوصف)
SECTIONS = {
    "خدمات": ("services", "خدمات", "مواقع تفتحها وتستخدمها مباشرة من المتصفح."),
    "ألعاب": ("games", "ألعاب", "للقاءات والبرامج، تُدار من جهاز واحد وتُعرض للجميع."),
    "شاشات": ("screens", "شاشات", "واجهات عربية للأجهزة التي نستخدمها كل يوم."),
}


def read_article(path):
    m = re.match(r"---\n(.*?)\n---\n(.*)", path.read_text(encoding="utf-8"), re.S)
    if not m:
        raise SystemExit(f"{path.name}: بيانات المقال بين سطري --- ناقصة")
    a = dict((k.strip(), v.strip()) for k, v in (l.split(":", 1) for l in m[1].splitlines() if ":" in l))
    for key in ("title", "slug", "date", "hijri", "summary"):
        if not a.get(key):
            raise SystemExit(f"{path.name}: الحقل {key} ناقص")
    if not re.fullmatch(r"[a-z0-9-]+", a["slug"]):
        raise SystemExit(f"{path.name}: slug يقبل حروفًا إنجليزية صغيرة وأرقامًا وشرطات فقط")
    a["body"] = markdown.markdown(m[2], extensions=["tables", "footnotes"])
    return a


def linkedin(color):
    return (f'<a class="in" href="{LINKEDIN}" target="_blank" rel="noopener" aria-label="حساب {NAME} في لينكدإن">'
            f'<img src="{{base}}img/linkedin-{color}.svg" alt=""></a>')


def page(title, desc, body, nav, base=""):
    links = "".join(f'<a href="{base}index.html#{i}">{t}</a>' for i, t in nav)
    return f"""<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta name="theme-color" content="#092239">
<link rel="icon" type="image/svg+xml" href="{base}img/symbol-color.svg">
<link rel="stylesheet" href="{base}brand.css">
<link rel="stylesheet" href="{base}site.css">
</head>
<body>
<header class="top"><div class="wrap">
<a class="logo" href="{base}index.html"><img src="{base}img/lockup-horizontal-color.svg" alt="{NAME}"></a>
{linkedin("blue").format(base=base)}
<nav aria-label="أقسام الموقع">{links}</nav>
</div></header>
{body}
<footer class="foot"><div class="wrap">
<img class="s" src="{base}img/symbol-negative.svg" alt="">
<div><b>{NAME}{linkedin("white").format(base=base)}</b>
<a href="{LINKEDIN}" target="_blank" rel="noopener" dir="ltr">linkedin.com/in/سلمان-الصقعبي</a></div>
</div></footer>
</body>
</html>
"""


def project(p, wide):
    tag = f'<span class="tag">{esc(p["status"])}</span>' if p.get("status") else ""
    src = f'<a class="src" href="{esc(p["code"])}" target="_blank" rel="noopener">الشيفرة المصدرية</a>' if p.get("code") else ""
    return f"""<div class="{'wide' if wide else 'card'}">
<img src="shots/{p['id']}.webp" width="960" height="600" alt="صورة من {esc(p['title'])}" loading="lazy">
<div class="t"><h3>{esc(p['title'])}{tag}</h3><p>{esc(p['text'])}</p>
<div class="acts"><a class="btn" href="{esc(p['url'])}" target="_blank" rel="noopener">{esc(p['action'])}</a>{src}</div></div>
</div>"""


def main():
    projects = json.loads((ROOT / "projects.json").read_text(encoding="utf-8"))
    articles = sorted((read_article(f) for f in (ROOT / "content/articles").glob("*.md") if not f.name.startswith("_")),
                      key=lambda a: a["date"], reverse=True)
    unknown = {p["kind"] for p in projects} - set(SECTIONS)
    if unknown:
        raise SystemExit(f"أنواع غير معروفة في projects.json: {unknown}")

    # قسم المقالات يظهر تلقائيًا مع أول مقال منشور
    nav, sections = [], []
    if articles:
        nav.append(("articles", "مقالات"))
        items = "".join(f'<li><a href="articles/{a["slug"]}.html"><h3>{esc(a["title"])}</h3></a>'
                        f'<p>{esc(a["summary"])}</p><p class="meta">{esc(a["hijri"])}</p></li>' for a in articles)
        sections.append(f'<section id="articles"><div class="wrap"><h2>مقالات</h2><ul class="arts">{items}</ul></div></section>')
    for kind, (sid, title, sub) in SECTIONS.items():
        ps = [p for p in projects if p["kind"] == kind]
        if not ps:
            continue
        nav.append((sid, title))
        inner = project(ps[0], True) if len(ps) == 1 else f'<div class="list">{"".join(project(p, False) for p in ps)}</div>'
        sections.append(f'<section id="{sid}"><div class="wrap"><h2>{title}</h2><p class="sub">{sub}</p>{inner}</div></section>')

    # أربعة أعمدة صاعدة؛ العمود الأقصر يحمل لينكدإن إن لم يكتمل العدد
    bars = [(f"#{i}", t, "") for i, t in reversed(nav)]
    if len(bars) < 4:
        bars.insert(0, (LINKEDIN, "لينكدإن", ' target="_blank" rel="noopener"'))
    bars = "".join(f'<a href="{h}"{x}>{t}</a>' for h, t, x in bars[-4:])
    first = nav[0]
    hero = f"""<div class="hero"><div class="wrap"><div class="say">
<h1>{NAME}</h1><p class="role">{ROLE}</p><p class="lead">{LEAD}</p>
<div class="btns"><a class="btn" href="#{first[0]}">ابدأ من {'المقالات' if first[0] == 'articles' else 'الخدمات'}</a><a class="btn line" href="{LINKEDIN}" target="_blank" rel="noopener">تواصل عبر لينكدإن</a></div>
</div><nav class="bars" aria-label="انتقال سريع">{bars}</nav></div></div>"""

    shutil.rmtree(OUT, ignore_errors=True)
    shutil.copytree(ROOT / "static", OUT)
    (OUT / "index.html").write_text(page(NAME, LEAD, hero + "<main>" + "".join(sections) + "</main>", nav), encoding="utf-8")
    (OUT / "articles").mkdir()
    for a in articles:
        body = f'<main><article><h1>{esc(a["title"])}</h1><p class="meta">{esc(a["hijri"])}</p>{a["body"]}</article></main>'
        (OUT / "articles" / f'{a["slug"]}.html').write_text(
            page(f'{a["title"]} — {NAME}', a["summary"], body, nav, "../"), encoding="utf-8")
    print(f"تم البناء: {len(projects)} مشاريع، {len(articles)} مقالات -> {OUT}")


if __name__ == "__main__":
    main()
