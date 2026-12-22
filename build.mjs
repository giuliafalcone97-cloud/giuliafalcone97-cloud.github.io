// Portfolio site builder for giulia-falcone.it
// Zero dependencies: needs only Node.js 18+.
// Reads content/site.json and content/projects/*.json, copies public/, writes dist/.
// Run: node build.mjs          (production)
//      PREVIEW=1 node build.mjs (also lists draft projects on the homepage)

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync, cpSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, "dist");
const PREVIEW = process.env.PREVIEW === "1";

const site = JSON.parse(readFileSync(join(ROOT, "content/site.json"), "utf8"));
// The site lives under this path (e.g. "/portfolio"); empty string = domain root.
const BASE = (site.basePath || "").replace(/\/+$/, "");
const ORIGIN = site.url.replace(/\/$/, "") + BASE;
const projectDir = join(ROOT, "content/projects");
const projects = readdirSync(projectDir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => ({ slug: f.replace(/\.json$/, ""), ...JSON.parse(readFileSync(join(projectDir, f), "utf8")) }))
  .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

const warnings = [];

// Locked projects: the page is encrypted in public/locked/pages.enc and opens with a password.
// Until that file exists, their card keeps pointing to externalUrl.
const LOCK_FILE = "locked/pages.enc";
const lockReady = existsSync(join(ROOT, "public", LOCK_FILE));

// ---------- helpers ----------
const esc = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Placeholders like [ADD: team] are highlighted so they can't slip into production unnoticed.
const PLACEHOLDER = /\[([A-Z][A-Z0-9 ,'’:;().\/\-–—?=&]*[A-Z0-9)?:][^\]]*)\]/g;

function inline(text = "") {
  let s = esc(text);
  s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, url) => {
    const external = /^https?:\/\//.test(url);
    return `<a href="${url}"${external ? ' rel="noopener"' : ""}>${label}</a>`;
  });
  s = s.replace(PLACEHOLDER, '<mark class="todo">[$1]</mark>');
  return s;
}

// Small Markdown subset: paragraphs, "- " bullets, "1. " numbered lists, **bold**, *italic*, `code`, [links](url).
function md(text = "") {
  if (!text) return "";
  const blocks = String(text).trim().split(/\n\s*\n/);
  return blocks
    .map((block) => {
      const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
      if (lines.every((l) => /^[-*] /.test(l)))
        return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^[-*] /, ""))}</li>`).join("")}</ul>`;
      if (lines.every((l) => /^\d+\. /.test(l)))
        return `<ol>${lines.map((l) => `<li>${inline(l.replace(/^\d+\. /, ""))}</li>`).join("")}</ol>`;
      return `<p>${inline(lines.join(" "))}</p>`;
    })
    .join("\n");
}

const countPlaceholders = (obj) => (JSON.stringify(obj).match(PLACEHOLDER) || []).length;

function imageExists(src) {
  return src && existsSync(join(ROOT, "public", src.replace(/^\//, "")));
}

// A figure. Missing image files render as a labelled box, so the layout can be reviewed before assets exist.
function figure(img = {}, { eager = false, cls = "" } = {}) {
  if (img.phone) cls += " figure--phone";
  const alt = img.alt ?? "";
  const caption = img.caption ? `<figcaption>${inline(img.caption)}</figcaption>` : "";
  if (!imageExists(img.image)) {
    if (img.image) warnings.push(`Missing image file: public${img.image}`);
    return `<figure class="figure ${cls}"><div class="img-placeholder" role="img" aria-label="${esc(
      alt || "Image to add"
    )}"><span class="img-placeholder__tag">Image to add</span><span>${inline(alt || "Add an image and its alt text")}</span></div>${caption}</figure>`;
  }
  const mobile = img.mobileImage && imageExists(img.mobileImage)
    ? `<source media="(max-width: 599px)" srcset="${esc(img.mobileImage)}">`
    : "";
  const w = img.width ? ` width="${img.width}"` : "";
  const h = img.height ? ` height="${img.height}"` : "";
  return `<figure class="figure ${cls}"><picture>${mobile}<img src="${esc(img.image)}" alt="${esc(alt)}"${w}${h} ${
    eager ? 'fetchpriority="high"' : 'loading="lazy"'
  } decoding="async"></picture>${caption}</figure>`;
}

function link(href, label, attrs = "") {
  return `<a href="${esc(href)}"${attrs}>${label}</a>`;
}

// ---------- layout ----------
function layout({ title, description, path, body, noindex = false, socialImage, bodyClass = "", home = false }) {
  const url = `${ORIGIN}${path}`;
  const og = socialImage ? `${ORIGIN}${socialImage}` : "";
  const nav = site.nav
    .map((n) => {
      const current = path === n.href || (n.href !== "/" && path.startsWith(n.href));
      return `<li><a href="${esc(n.href)}"${current ? ' aria-current="page"' : ""}>${esc(n.label)}</a></li>`;
    })
    .join("");
  const contacts = [
    site.contact.email && link(`mailto:${site.contact.email}`, "Email"),
    site.contact.linkedin && link(site.contact.linkedin, "LinkedIn", ' rel="noopener"'),
    site.contact.cv && link(site.contact.cv, site.contact.cvLabel || "CV"),
    site.contact.phone && link(`tel:${site.contact.phone.replace(/\s/g, "")}`, esc(site.contact.phone)),
  ]
    .filter(Boolean)
    .map((a) => `<li>${a}</li>`)
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
${noindex ? '<meta name="robots" content="noindex">' : ""}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
${og ? `<meta property="og:image" content="${esc(og)}"><meta name="twitter:card" content="summary_large_image">` : ""}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/cormorant-300.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/site.css">${home ? '\n<link rel="preload" href="/fonts/jersey-10.woff2" as="font" type="font/woff2" crossorigin>\n<link rel="preload" href="/fonts/pinyon-script.woff2" as="font" type="font/woff2" crossorigin>\n<link rel="stylesheet" href="/css/home.css">\n' + OPENING : ""}
</head>
<body class="${bodyClass}">
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  <div class="container site-header__inner">
    ${home ? lockup() : `<a class="site-name" href="/">${esc(site.name)}</a>`}
    <nav aria-label="Main">
      <ul class="nav">${nav}</ul>
    </nav>
  </div>
</header>
<main id="main" tabindex="-1">
${body}
</main>
${home ? "" : `<footer class="site-footer" id="contact">
  <div class="container">
    <h2 class="site-footer__title">${esc(site.footer.title)}</h2>
    <p class="site-footer__lead">${inline(site.footer.lead)}</p>
    <ul class="contact-links">${contacts}</ul>
    <p class="site-footer__copy">© ${new Date().getFullYear()} ${esc(site.name)}</p>
  </div>
</footer>`}
</body>
</html>`;
}

// ---------- homepage ----------
function cardHref(p) {
  if (p.status === "published" || (PREVIEW && p.status === "draft")) return `/work/${p.slug}/`;
  if (p.status === "locked" && (lockReady || PREVIEW)) return `/work/${p.slug}/`;
  if (p.externalUrl) return p.externalUrl;
  return null;
}

// Decides before the first paint if the opening plays: on a new visit or a reload,
// not when coming back from another page, with a #link or with reduced motion.
const OPENING = `<script>try{if(!location.hash&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&(!sessionStorage.getItem("greeted")||performance.getEntriesByType("navigation")[0]?.type==="reload"))document.documentElement.classList.add("is-closed","is-intro")}catch{}</script>`;

// Name lockup: pixel first name, script surname.
function lockup() {
  const [first, ...last] = site.name.split(" ");
  return `<a class="lockup" href="/" aria-label="${esc(site.name)}"><span class="lockup__pixel" aria-hidden="true">${esc(first)}</span><span class="lockup__script" aria-hidden="true">${esc(last.join(" "))}</span></a>`;
}

// Drawn or recorded visuals of the homepage cards. Locked and NDA projects never show real screens.
const VISUALS = {
  phone: (p) => {
    const dir = `/images/${p.slug}`;
    return `<div class="phones"><img class="phone phone--side" src="${dir}/notices.webp" alt="" width="780" height="1688" loading="lazy">
      <div class="phone phone--main"><video data-motion muted loop playsinline preload="metadata" poster="${dir}/home.webp" src="${dir}/walkthrough.mp4" aria-label="Recording of the prototype: the home screen, a stop without a reliable time, the tram line and the ticket at the gate"></video></div>
      <img class="phone phone--side" src="${dir}/pass.webp" alt="" width="780" height="1688" loading="lazy"></div>`;
  },
  catalogue: () => {
    const goods = [
      '<path d="M0-26c-16-12-34 0-32 22 2 20 16 34 32 28 16 6 30-8 32-28 2-22-16-34-32-22z"/><path d="M0-26c0-10 5-17 13-20"/>',
      '<rect x="-38" y="-16" width="76" height="32" rx="16" transform="rotate(-35)"/><path d="M0-16V16" transform="rotate(-35)"/>',
      '<path d="M0-14 42 20H-42Z"/><path d="M0-14v-8c10-2 12-18 0-18-7 0-10 4-10 9"/>',
      '<path d="M-28-20h50v26c0 14-9 22-25 22s-25-8-25-22z"/><path d="M22-12h8c14 0 14 24 0 24h-9"/>',
    ];
    let tiles = "";
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++)
      tiles += `<g transform="translate(${80 + c * 160} ${83 + r * 167})"><rect x="-72" y="-75" width="144" height="150" fill="#fff"/><g fill="none" stroke="#121212" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${goods[(c + r * 2) % 4]}</g></g>`;
    return `<svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${tiles}<rect class="pick" x="8" y="8" width="144" height="150" fill="none" stroke="#2b32ff" stroke-width="10"/></svg>`;
  },
  token: () => {
    const petals = Array.from({ length: 24 }, (_, i) => `<ellipse rx="118" ry="44" transform="rotate(${i * 7.5})"/>`).join("");
    return `<div class="coin"><svg viewBox="-200 -200 400 400" aria-hidden="true"><circle r="190" fill="#2b32ff"/><circle r="172" fill="none" stroke="#fff" stroke-width="2"/><circle r="160" fill="none" stroke="#fff" stroke-width="9" stroke-dasharray="2 8.05"/><g class="rosette" fill="none" stroke="#fff" stroke-width="1.4">${petals}</g><circle r="34" fill="#fdd131"/></svg></div>`;
  },
  rfid: () => {
    const boxes = (fill, stroke) => Array.from({ length: 9 }, (_, i) => {
      const h = [150, 96, 124][i % 3];
      return `<g transform="translate(${i * 180 - 360} ${372 - h})"><rect width="128" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="4"/><path d="M50 0v26h28V0" fill="none" stroke="${stroke}" stroke-width="4"/></g>`;
    }).join("");
    return `<svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><clipPath id="before"><rect width="400" height="500"/></clipPath><clipPath id="after"><rect x="400" width="400" height="500"/></clipPath></defs>
      <path d="M0 374h800" stroke="#fff" stroke-width="4"/>
      <g clip-path="url(#before)"><g class="belt">${boxes("none", "#fff")}</g></g><g clip-path="url(#after)"><g class="belt">${boxes("#22ff7a", "#121212")}</g></g>
      <g fill="none" stroke="#22ff7a" stroke-width="4">${[60, 110, 160].map((r, i) => `<path class="wave" style="animation-delay:${i * 0.3}s" d="M${400 - r} 190A${r} ${r} 0 0 1 ${400 + r} 190"/>`).join("")}</g>
      <path d="M400 190V440" stroke="#22ff7a" stroke-width="8"/></svg>`;
  },
};

const LOCK_ICON = '<svg class="lock-icon" viewBox="0 0 12 14" width="12" height="14" aria-hidden="true"><path d="M3 6V4a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="1" y="6" width="10" height="7.5" rx="1" fill="currentColor"/></svg>';

function projectCard(p) {
  const c = p.card || {};
  const href = cardHref(p);
  const title = esc(c.title || p.title);
  const shut = p.status === "locked" || p.status === "nda";
  const state = shut ? `<span class="work__state">${LOCK_ICON}${esc(p.status === "nda" ? c.badge || "Under NDA" : lockReady || PREVIEW ? "Password on request" : "Case study")}</span>` : "";
  const live = p.live ? ` data-live="/${esc(p.live.path)}/html/home.html?position=cinque-giornate&amp;rig=off" data-live-title="${esc(p.live.title)}"` : "";
  return `<li class="work work--${esc(c.visual || "plain")}" id="card-${esc(p.slug)}">
    <div class="shot"${live}><div class="shot__media">${VISUALS[c.visual] ? VISUALS[c.visual](p) : ""}</div>
      ${(c.xray || []).length ? `<ul class="xray">${c.xray.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      ${p.live ? '<button type="button" class="chip chip--solid shot__try" data-try hidden>Try it here</button>' : ""}
    </div>
    <div class="work__text"><h3>${href ? `<a href="${esc(href)}"${/^https?:/.test(href) ? ' rel="noopener"' : ""}>${title}</a>` : title}</h3>${state}
      <p>${inline(c.line || "")}</p></div></li>`;
}

function home() {
  const listed = projects.filter((p) => p.status !== "draft" || PREVIEW || p.externalUrl);
  const c = site.home.chat;
  const anchor = (l) => `<a class="chip" href="${esc(l.href)}"${/^https?:/.test(l.href) ? ' rel="noopener"' : ""}>${esc(l.label)}</a>`;
  const body = `<div class="intro" aria-hidden="true" data-intro>${(c.intro || []).map((t) => `<span>${esc(t)}</span>`).join("")}</div>
<div class="desk">
<section class="talk" aria-label="Introduction">
  <div class="log" role="log" tabindex="0" aria-label="Conversation" data-log>
    <h1 class="msg">${esc(c.title)}</h1>
    <p class="msg" data-clock="${esc(c.clock)}">${esc(c.place)}</p>
    ${c.messages.map((m) => `<p class="msg">${esc(m)}</p>`).join("")}
  </div>
  <div class="asks" data-asks role="group" aria-label="Ask me">${c.options.map((o, i) => `<button type="button" class="chip"${o.first ? "" : " data-later"} data-ask="${i}">${esc(o.ask)}</button>`).join("")}</div>
  <div hidden>${c.options.map((o, i) => `<div data-answer="${i}" data-show="${esc(o.show || "")}" data-action="${esc(o.action || "")}">${o.reply.map((r) => `<p class="msg">${esc(r)}</p>`).join("")}${o.links.length ? `<p class="links">${o.links.map(anchor).join("")}</p>` : ""}</div>`).join("")}</div>
  <div class="tools"><button type="button" class="switch" role="switch" aria-checked="false" data-xray><span class="switch__track"></span>X-ray the projects</button><button type="button" class="pause" data-pause>Pause motion</button></div>
</section>
<div class="side">
  <section id="work" aria-labelledby="work-title"><h2 id="work-title" class="visually-hidden">${esc(site.home.workTitle)}</h2>
  <ul class="works">${listed.map(projectCard).join("")}</ul></section>
  <footer class="hello" id="contact"><h2>${esc(site.footer.title)}</h2>
    <p class="links">${[["Email", `mailto:${site.contact.email}`], ["LinkedIn", site.contact.linkedin], [site.contact.cvLabel || "CV", site.contact.cv]].filter((x) => x[1]).map(([label, href]) => anchor({ label, href })).join("")}</p>
    <p>© ${new Date().getFullYear()} ${esc(site.name)}</p></footer>
</div></div>
<script src="/js/home.js" defer onerror="document.documentElement.className=''"></script>`;
  return layout({ title: site.seo.title, description: site.seo.description, path: "/", body, socialImage: site.seo.socialImage, bodyClass: "home", home: true });
}

// ---------- about ----------
function about() {
  const a = site.about;
  const exp = (a.experience || [])
    .map((e) => `<li><span class="exp__role">${esc(e.role)}</span> · ${esc(e.company)} <span class="exp__years">${esc(e.years)}</span></li>`)
    .join("");
  const body = `
<article class="container narrow page">
  <h1 class="page__title">${esc(a.title)}</h1>
  ${a.photo ? figure({ image: a.photo, alt: a.photoAlt }, { eager: true, cls: "about__photo" }) : ""}
  <div class="prose">${md(a.body)}</div>
  ${exp ? `<h2>Experience</h2><ul class="exp">${exp}</ul>` : ""}
</article>`;
  return layout({ title: `About — ${site.name}`, description: a.description, path: "/about/", body });
}

// ---------- interactive blocks ----------
// Click-through made of real screens. Without JavaScript every step is visible, in order.
function walkthrough(s) {
  const steps = s.steps || [];
  const n = steps.length;
  return `<div class="walk walk--${esc(s.device || "desktop")}" data-walk role="group" aria-label="${esc(s.walkLabel || "Click-through of the flow")}">
    <ol class="walk__steps">${steps.map((st, i) => `<li><button type="button" class="walk__tab" data-go="${i}"><span class="walk__num">${i + 1}</span>${esc(st.label)}</button></li>`).join("")}</ol>
    <div class="walk__stage">${steps.map((st, i) => {
      const h = st.hotspot;
      const spot = h && i < n - 1 ? `<button type="button" class="walk__spot" data-go="${i + 1}" style="left:${h[0]}%;top:${h[1]}%;width:${h[2]}%;height:${h[3]}%"><span class="visually-hidden">${esc(st.hotspotLabel || "Next step")}</span></button>` : "";
      return `<figure class="walk__step" data-step="${i}"><div class="walk__screen"><img src="${esc(st.image)}" alt="${esc(st.alt)}" width="${st.width}" height="${st.height}" loading="lazy" decoding="async">${spot}</div><figcaption><strong>${i + 1}. ${esc(st.label)}.</strong> ${inline(st.text)}</figcaption></figure>`;
    }).join("")}</div>
    <div class="walk__nav"><button type="button" class="btn" data-prev>Back</button><button type="button" class="btn btn--solid" data-next>Next step</button></div>
  </div>`;
}

// Sections that share one live prototype: it stays next to the text and follows it.
function liveChapter(list, p) {
  const L = p.live;
  const src = (x) => `/${L.path}/${x}`;
  const chapter = list[0].chapter ? `<div class="chapter container" role="presentation"><p class="chapter__title">${esc(list[0].chapter)}</p></div>` : "";
  return `${chapter}<div class="live container" data-live>
    <div class="live__text">${list.map((s) => `<section class="live__section"${s.anchor ? ` id="${esc(s.anchor)}"` : ""} >
      ${s.eyebrow ? `<p class="eyebrow">${esc(s.eyebrow)}</p>` : ""}<h2>${inline(s.heading)}</h2>${md(s.body)}
      <div class="live__buttons" role="group" aria-label="Screens of the prototype">${s.live.map((l) => `<button type="button" class="btn" data-screen data-src="${esc(src(l.src))}" data-still="${esc(l.still)}">${esc(l.label)}</button>`).join("")}</div>
      <div class="live__stills"><figure class="figure figure--phone"><img data-inline-still src="${esc(s.live[0].still)}" alt="${esc(`Prototype screen: ${s.live[0].label}`)}" width="780" height="1688" loading="lazy" decoding="async"></figure></div>
    </section>`).join("")}</div>
    <div class="live__aside"><div class="live__sticky">
      <div class="live__phone"><iframe title="${esc(L.title)}" data-frame loading="lazy" width="390" height="844"></iframe></div>
      <p class="live__note" data-live-note>${inline(L.note)}</p>
    </div></div>
  </div>`;
}

function sectionsHtml(p) {
  const out = [];
  const list = p.sections || [];
  for (let i = 0; i < list.length; i++) {
    if (p.live && list[i].live) {
      const group = [];
      while (i < list.length && list[i].live) group.push(list[i++]);
      i--;
      out.push(liveChapter(group, p));
    } else out.push(sectionHtml(list[i], p));
  }
  return out.join("\n");
}

// ---------- project page ----------
function sectionHtml(s, p) {
  const id = s.anchor ? ` id="${esc(s.anchor)}"` : "";
  const eyebrow = s.eyebrow ? `<p class="eyebrow">${esc(s.eyebrow)}</p>` : "";
  const heading = s.heading ? `<h2>${inline(s.heading)}</h2>` : "";
  const imgs = s.images || [];
  const chapter = s.chapter
    ? `<div class="chapter container" role="presentation"><p class="chapter__title">${esc(s.chapter)}</p></div>`
    : "";
  let inner;
  switch (s.layout) {
    case "quote":
      inner = `<figure class="quote"><blockquote>${md(s.quote?.text)}</blockquote>${
        s.quote?.by ? `<figcaption>— ${esc(s.quote.by)}</figcaption>` : ""
      }</figure>`;
      break;
    case "stats":
      inner = `${heading}<dl class="stats">${(p.stats || [])
        .map((st) => `<div class="stat"><dt>${inline(st.label)}</dt><dd>${esc(st.figure)}</dd></div>`)
        .join("")}</dl>`;
      break;
    case "grid":
      inner = `<div class="text">${eyebrow}${heading}${md(s.body)}</div>${
        imgs.length ? `<div class="grid-images${imgs.every((i) => i.phone) ? " grid-images--phones" : ""}">${imgs.map((i) => figure(i)).join("")}</div>` : ""
      }`;
      break;
    case "full":
      inner = `<div class="text">${eyebrow}${heading}${md(s.body)}</div>${imgs.map((i) => figure(i, { cls: "figure--full" })).join("")}`;
      break;
    case "split":
      inner = `<div class="split"><div class="text">${eyebrow}${heading}${md(s.body)}</div><div class="media${imgs.length && imgs.every((i) => i.phone) ? " media--phones" : ""}">${imgs
        .map((i) => figure(i))
        .join("")}</div></div>`;
      break;
    case "map":
      inner = `<div class="text">${eyebrow}${heading}${md(s.body)}</div><div class="map-scroll" tabindex="0" role="region" aria-label="Process map">${imgs.map((i) => figure(i)).join("")}</div>
        <ol class="pains">${(s.cards || []).map((c) => `<li><h3>${esc(c.title)}</h3><p><span class="pains__tag">Pain point</span>${inline(c.pain)}</p><p><span class="pains__tag">Design response</span>${inline(c.response)}</p></li>`).join("")}</ol>`;
      break;
    case "walkthrough":
      inner = `<div class="text">${eyebrow}${heading}${md(s.body)}</div>${walkthrough(s)}`;
      break;
    default:
      inner = `<div class="text text--narrow">${eyebrow}${heading}${md(s.body)}</div>${imgs.map((i) => figure(i)).join("")}`;
  }
  return `${chapter}<section class="cs-section container cs-section--${esc(s.layout || "text")}"${id}>${inner}</section>`;
}

function projectPage(p) {
  const f = p.facts || {};
  const sum = p.summary || {};
  const factsRow = [
    ["Role", f.role],
    ["Client", f.client],
    ["Platform", f.platform],
    ["Timeline", f.timeline],
    ["Team", f.team],
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${inline(v)}</dd></div>`)
    .join("");
  const summaryItems = [
    ["Situation", sum.situation],
    ["The problem", sum.problem],
    ["What I did", sum.whatIDid],
    ["Challenges", sum.challenges],
    ["Highlights", sum.highlights],
    ["Results", sum.results],
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `<div class="summary__item"><h3>${k}</h3>${md(v)}</div>`)
    .join("");
  const toc = (p.sections || [])
    .filter((s) => s.anchor && s.tocLabel)
    .map((s) => `<li><a href="#${esc(s.anchor)}">${esc(s.tocLabel)}</a></li>`)
    .join("");
  const next = projects.find((x) => x.slug === p.next);
  const nextHref = next ? cardHref(next) : null;
  const n = countPlaceholders(p);
  if (n) warnings.push(`${p.slug}: ${n} placeholder(s) still to fill`);
  const draftBanner =
    p.status === "draft"
      ? `<div class="draft-banner" role="note">Draft: this page is not linked from the homepage and is hidden from search engines.${
          n ? ` ${n} placeholder(s) left to fill.` : ""
        }</div>`
      : "";

  const body = `${draftBanner}
<article class="case-study">
  <header class="cs-hero container" id="hero">
    <p class="eyebrow">Case study</p>
    <h1>${inline(p.title)}</h1>
    <div class="cs-hero__intro">${md(p.intro)}</div>
    ${p.heroImages ? `<div class="grid-images grid-images--phones">${p.heroImages.map((i) => figure(i, { eager: true })).join("")}</div>` : figure(p.hero, { eager: true, cls: "figure--hero" })}
    <dl class="facts">${factsRow}</dl>
  </header>
  ${summaryItems ? `<section class="cs-section container" id="summary" aria-labelledby="summary-title">
    <h2 id="summary-title" class="visually-hidden">Summary</h2>
    <div class="summary${p.summaryImage?.image || p.summaryImage?.alt ? " summary--with-media" : ""}">
      <div class="summary__grid">${summaryItems}</div>
      ${p.summaryImage ? figure(p.summaryImage) : ""}
    </div>
  </section>` : ""}
  ${toc ? `<nav class="toc container" aria-label="On this page"><ul>${toc}</ul></nav>` : ""}
  ${sectionsHtml(p)}
  <nav class="cs-next container" aria-label="More projects">
    ${nextHref ? `<a class="cs-next__link" href="${esc(nextHref)}">Next project: ${esc(next.card?.title || next.title)} <span aria-hidden="true">→</span></a>` : ""}
    <a class="cs-next__back" href="/#work"><span aria-hidden="true">←</span> Back to all projects</a>
  </nav>
</article>${p.live || (p.sections || []).some((s) => s.layout === "walkthrough") ? '\n<script src="/js/case-study.js" defer></script>' : ""}`;
  return layout({
    title: `${p.shortTitle || p.title} — Case study — ${site.name}`,
    description: p.meta?.description || "",
    path: `/work/${p.slug}/`,
    body,
    noindex: p.status !== "published",
    socialImage: p.meta?.socialImage || p.hero?.image,
  });
}

// ---------- locked pages ----------
function lockPage(p) {
  const title = p.card?.title || p.title;
  const mail = `mailto:${site.contact.email}?subject=${encodeURIComponent(`Portfolio password: ${title}`)}`;
  const body = `<div class="container narrow page">
  <p class="eyebrow">Case study</p>
  <h1 class="page__title">${esc(title)}</h1>
  <p>This project is protected by a password. One password opens all the protected projects.</p>
  <form class="lock" data-lock="${esc(p.slug)}" data-file="/${LOCK_FILE}">
    <label for="pw">Password</label>
    <div class="lock__row"><input id="pw" type="password" autocomplete="off" required><button type="button" class="btn" data-eye aria-pressed="false">Show</button></div>
    <p data-msg role="alert"></p>
    <button class="btn btn--solid" data-open>Open the project</button>
  </form>
  <p>Don't have it? <a href="${esc(mail)}">Ask me by email</a>.</p>
  <noscript><p>This page needs JavaScript to be unlocked.</p></noscript>
</div>
<script src="/js/lock.js" defer></script>`;
  return layout({ title: `${title} — ${site.name}`, description: "Protected case study", path: `/work/${p.slug}/`, body, noindex: true });
}

// ---------- 404 + sitemap ----------
function notFound() {
  const body = `<div class="container narrow page"><h1 class="page__title">Page not found</h1><p>This page doesn't exist or has moved.</p><p><a href="/#work">See my work</a></p></div>`;
  return layout({ title: `Page not found — ${site.name}`, description: "Page not found", path: "/404.html", body, noindex: true });
}

function sitemap(paths) {
  const base = ORIGIN;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${base}${p}</loc></url>`).join("\n")}
</urlset>
`;
}

// ---------- write ----------
// Files that must sit at the domain root, whatever the base path.
const ROOT_FILES = new Set(["404.html", "robots.txt", "root-index"]);
// Styles and scripts get a version in their address (?v=...), so browsers never mix old and new files.
const version = (file) => createHash("sha256").update(readFileSync(join(ROOT, "public", file))).digest("hex").slice(0, 8);
function write(path, text) {
  const file = join(OUT, ROOT_FILES.has(path) ? "" : BASE, path === "root-index" ? "index.html" : path);
  mkdirSync(dirname(file), { recursive: true });
  // Internal links are written as "/..." in the content; add the base path here.
  const out = path.endsWith(".html") ? text.replace(/(\s(?:href|src|srcset|poster|data-live|data-src|data-still|data-file)=")\/(?!\/)/g, `$1${BASE}/`) : text;
  const versioned = path.endsWith(".html") ? out.replace(/(\s(?:href|src)="[^"?]*?\/((?:css|js)\/[\w-]+\.(?:css|js)))"/g, (m, url, f) => (existsSync(join(ROOT, "public", f)) ? `${url}?v=${version(f)}"` : m)) : out;
  writeFileSync(file, versioned);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
if (existsSync(join(ROOT, "public"))) cpSync(join(ROOT, "public"), join(OUT, BASE), { recursive: true });

const sitePlaceholders = countPlaceholders(site);
if (sitePlaceholders) warnings.push(`content/site.json: ${sitePlaceholders} placeholder(s) still to fill`);
write("index.html", home());
write("about/index.html", about());
write("404.html", notFound());
const indexable = ["/", "/about/"];
const lockedPages = {};
for (const p of projects) {
  if (p.status === "locked") {
    if (PREVIEW) {
      write(`work/${p.slug}/index.html`, projectPage(p));
      lockedPages[p.slug] = readFileSync(join(OUT, BASE, `work/${p.slug}/index.html`), "utf8").replace(/(\.(?:css|js))\?v=[0-9a-f]{8}"/g, '$1"');
    } else if (lockReady) write(`work/${p.slug}/index.html`, lockPage(p));
  }
  if (p.status === "published" || p.status === "draft") {
    write(`work/${p.slug}/index.html`, projectPage(p));
    if (p.status === "published") indexable.push(`/work/${p.slug}/`);
  }
}
write("sitemap.xml", sitemap(indexable));
if (BASE)
  write("root-index", `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(site.seo.title)}</title>
<link rel="canonical" href="${ORIGIN}/">
<meta http-equiv="refresh" content="0; url=${BASE}/">
</head>
<body><p><a href="${BASE}/">Go to the portfolio</a></p></body>
</html>
`);
if (existsSync(join(ROOT, "CNAME"))) cpSync(join(ROOT, "CNAME"), join(OUT, "CNAME"));
write(
  "robots.txt",
  `User-agent: *\nAllow: /\nDisallow: ${BASE}/prototypes/\n\nSitemap: ${ORIGIN}/sitemap.xml\n`
);

// Preview only: page to choose the password. Its bundle is readable, so it must never be public.
if (PREVIEW && existsSync(join(ROOT, "private/set-password.html"))) {
  const TYPES = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", svg: "image/svg+xml" };
  for (const slug of Object.keys(lockedPages))
    lockedPages[slug] = lockedPages[slug].replace(new RegExp(`(\\ssrc=")${BASE}(/images/[^"]+)`, "g"), (m, pre, src) =>
      `${pre}data:${TYPES[src.split(".").pop()]};base64,${readFileSync(join(ROOT, "public", src)).toString("base64")}`);
  write("set-password/bundle.json", JSON.stringify(lockedPages));
  write("set-password/index.html", readFileSync(join(ROOT, "private/set-password.html"), "utf8"));
  if (lockReady) for (const p of projects.filter((x) => x.status === "locked")) write(`locked-test/${p.slug}/index.html`, lockPage(p));
}

console.log(`Built ${OUT}${PREVIEW ? " (preview: drafts listed)" : ""}`);
for (const w of [...new Set(warnings)]) console.log(`  ! ${w}`);
