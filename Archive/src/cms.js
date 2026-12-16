// Connection to the Crest Himalaya CMS (Laravel API).
// The website loads its content from the CMS when it starts. If the CMS can't be reached,
// the built-in content in data.js and index.html is used, so the site never breaks.
// Set the CMS address in .env:  VITE_CMS_URL=https://cms.cresthimalaya.com
import { TREKS, FAQS, GUIDES, POSTS, VIDEOS, REELS, DEPARTURES, CHAT_INFO, CHAT_DATA } from "./data.js";

export const CMS_URL = String(import.meta.env.VITE_CMS_URL || "").replace(/\/+$/, "");
const LANG_KEY = "crest-lang";

// Live CMS state (empty until loadContent() succeeds)
export const CMS = { live: false, locale: "en", dir: "ltr", languages: [], ui: {}, sections: {}, settings: null, categories: [], team: [], reviews: [], menu: null };

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Interface text: CMS translation, else the English fallback given in the code. {name} placeholders are filled from vars. */
export function t(key, fallback = key, vars) {
  let s = CMS.ui[key] ?? fallback;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return s;
}

/** Image source: CMS images are absolute URLs; built-in ones are file names in public/img. */
export function img(src) {
  if (!src) return "";
  return /^(https?:|data:|\/)/.test(src) ? src : `img/${src}`;
}

/** Read a value from the CMS homepage sections, e.g. sec("why.title"). Empty strings count as missing. */
export function sec(path) {
  const v = path.split(".").reduce((o, k) => (o == null ? o : o[k]), CMS.sections);
  return v === "" || (Array.isArray(v) && !v.length) ? null : v;
}

function requestedLang() {
  const q = new URLSearchParams(location.search).get("lang");
  if (q) return q.toLowerCase();
  try { const s = localStorage.getItem(LANG_KEY); if (s) return s; } catch {}
  return (navigator.language || "en").slice(0, 2).toLowerCase();
}

export function setLang(code) {
  try { localStorage.setItem(LANG_KEY, code); } catch {}
  const url = new URL(location.href);
  url.searchParams.set("lang", code);
  location.href = url.toString();
}

const replace = (arr, items) => arr.splice(0, arr.length, ...items);

function apply(d) {
  Object.assign(CMS, {
    live: true, locale: d.locale, dir: d.dir, languages: d.languages || [], ui: d.ui || {}, sections: d.sections || {},
    settings: d.settings || null, categories: d.categories || [], team: d.team || [], reviews: d.reviews || [], menu: d.menu || null,
  });
  const trekRow = (t) => ({ ...t, months: t.months || [], tags: t.tags || [], highlights: t.highlights || [], itinerary: t.itinerary || [] });
  if (d.treks?.length) replace(TREKS, d.treks.map(trekRow));
  // the chat assistant is English only: English treks / FAQs when the page is in another language
  CHAT_DATA.treks = d.chat?.treks?.length ? d.chat.treks.map(trekRow) : null;
  CHAT_DATA.faqs = d.chat?.faqs ? d.chat.faqs : null;
  replace(DEPARTURES, (d.departures || []).filter((x) => TREKS.some((t) => t.id === x.trek)));
  replace(FAQS, d.faqs || []);
  replace(GUIDES, (d.guides || []).map((g) => ({ icon: g.icon, t: g.title, d: g.summary || "", img: g.img || "", href: "#", slug: g.slug, doc: g.has_content })));
  replace(POSTS, (d.posts || []).map((p) => ({ cat: p.cat || "", date: p.date, title: p.title, excerpt: p.excerpt || "", img: p.img, href: "#", slug: p.slug, doc: p.has_content })));
  replace(VIDEOS, (d.videos || []).filter((v) => v.type === "video"));
  replace(REELS, (d.videos || []).filter((v) => v.type === "reel"));
  const chat = d.settings?.chat || {};
  for (const [k, v] of Object.entries(chat)) if (v != null && v !== "" && !(Array.isArray(v) && !v.length)) CHAT_INFO[k] = v;

  document.documentElement.lang = d.locale;
  document.documentElement.dir = d.dir;
  // Joined / non-Latin scripts (Arabic, Hebrew, Devanagari, CJK…) must not get the wide brand letter-spacing
  const complex = d.dir === "rtl" || /^(ne|hi|mr|bn|pa|gu|ta|te|kn|ml|si|th|lo|km|my|bo|dz|zh|ja|ko|ka|hy|am)\b/.test(d.locale);
  document.documentElement.classList.toggle("script-complex", complex);
  try { localStorage.setItem(LANG_KEY, d.locale); } catch {}
}

/** Load all homepage content in one request. Resolves true when CMS content is in use. */
export async function loadContent() {
  if (!CMS_URL) return false;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(`${CMS_URL}/api/v1/site?lang=${encodeURIComponent(requestedLang())}`, { signal: ctrl.signal, cache: "no-store", headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    apply((await res.json()).data);
    return true;
  } catch (e) {
    console.warn("[Crest CMS] Content service unavailable, showing built-in content.", e);
    // During development make this impossible to miss (never shown on the live site)
    if (import.meta.env.DEV) {
      const bar = document.createElement("div");
      bar.setAttribute("role", "alert");
      bar.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:9999;background:#b3261e;color:#fff;font:600 13px/1.4 system-ui,sans-serif;padding:10px 16px;text-align:center";
      bar.textContent = `Development notice: the website could not load content from the CMS at ${CMS_URL || "(VITE_CMS_URL is empty)"}, so it shows the built-in content. Is the backend running (php artisan serve)? See the browser console for details.`;
      document.body.append(bar);
    }
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** Full article or travel guide (type: "posts" | "guides"). */
export async function fetchDoc(type, slug) {
  const res = await fetch(`${CMS_URL}/api/v1/${type}/${encodeURIComponent(slug)}?lang=${CMS.locale}`, { cache: "no-store", headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()).data;
}

/**
 * Safe, forgiving formatting for articles and travel guides. HTML is always escaped.
 * Understands Markdown and text pasted from Word:
 *   headings  "## Title", a line that is all **bold**, a line ending in ":", or a short stand-alone title line
 *   bullets   - * + • ● ▪ ◦ ○ and Word's pasted symbol bullets; sub-points ("o", ◦, ▪ or indented) are nested
 *   numbers   "1." "1)" "a." "a)" "ii." -> numbered lists (keeps the starting number)
 *   inline    **bold**, *italic*, [link text](https://...), and a short "Label:" at the start of a line is bolded
 */
const MD_BULLET = /^([ \t]*)([-*+•●▪■◦○‣·⁃]|o(?=[ \t]))[ \t]+(.*)$/;
const MD_NUM = /^([ \t]*)(\d{1,3}|[a-zA-Z]|ii|iii|iv|vi|vii|viii|ix|x)[.)][ \t]+(.*)$/;
const MD_SUB = new Set(["o", "◦", "○", "▪", "", "", "·"]);
export function md(text) {
  const inline = (s) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,;:!?]|$)/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  // "Spring: warm days" -> bold label (short label, not a link or a time)
  const labelled = (s) => {
    const m = s.match(/^([^:*/\[\]]{2,40}?):[ \t]+(\S.*)$/);
    return m && !/\d$/.test(m[1]) ? `<strong>${inline(m[1])}:</strong> ${inline(m[2])}` : inline(s);
  };
  const indentOf = (s) => s.replace(/\t/g, "    ").length;
  // text typed in the admin uses Windows line breaks (\r\n) and Word pastes non-breaking spaces; normalise first
  const lines = String(text || "").replace(/\r\n?/g, "\n").replace(/ /g, " ").trim().split("\n");
  const blank = (i) => i < 0 || i >= lines.length || !lines[i].trim();
  const nextLine = (i) => { let j = i + 1; while (j < lines.length && !lines[j].trim()) j++; return j < lines.length ? lines[j] : ""; };
  const nextIsList = (i) => { const n = nextLine(i); return !!n && (MD_BULLET.test(n) || MD_NUM.test(n)); };
  // a short title line: followed by a list, or by a longer sentence (Word pastes often have no blank lines)
  const isTitleBefore = (i) => {
    if (nextIsList(i)) return true;
    const next = nextLine(i).trim();
    return !!next && /[.!?…:)]$/.test(next) && next.length > lines[i].trim().length + 15;
  };
  const out = [];
  let list = null; // { tag, attrs, items:[{html, subs:[]}], indent, marker }
  const closeList = () => {
    if (!list) return;
    const sub = (s) => `<${s.tag}${s.attrs}>${s.items.map((x) => `<li>${x}</li>`).join("")}</${s.tag}>`;
    out.push(`<${list.tag}${list.attrs}>${list.items.map((it) => `<li>${it.html}${it.subs.map(sub).join("")}</li>`).join("")}</${list.tag}>`);
    list = null;
  };
  const olAttrs = (n) => {
    if (/^\d+$/.test(n)) return n === "1" ? "" : ` start="${Number(n)}"`;
    if (/^(ii|iii|iv|vi|vii|viii|ix|x)$/.test(n)) return ` type="i"`;
    return /[A-Z]/.test(n) ? ` type="A"` : ` type="a"`;
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line) continue; // blank lines only separate things

    const b = raw.match(MD_BULLET);
    const n = !b && raw.match(MD_NUM);
    if (b || n) {
      const [, ind, mark, body] = b || n;
      const tag = b ? "ul" : "ol";
      const html = labelled(body.trim());
      const tight = !blank(i - 1); // no blank line before: still the same list
      const isSub = list && (indentOf(ind) > list.indent
        || (tight && b && list.tag === "ul" && mark !== list.marker && MD_SUB.has(mark))       // Word "o" sub-bullets
        || (tight && n && list.tag === "ol" && /^[a-z]$/i.test(mark) && /^\d/.test(list.marker))); // 1. … a. …
      if (isSub && list.items.length) {
        const parent = list.items[list.items.length - 1];
        let s = parent.subs[parent.subs.length - 1];
        if (!s || s.tag !== tag) { s = { tag, attrs: tag === "ol" ? olAttrs(mark) : "", items: [] }; parent.subs.push(s); }
        s.items.push(html);
        continue;
      }
      if (list && list.tag !== tag) closeList();
      if (!list) list = { tag, attrs: tag === "ol" ? olAttrs(mark) : "", items: [], indent: indentOf(ind), marker: mark };
      list.items.push({ html, subs: [] });
      continue;
    }

    // an indented line straight after a list item continues that item
    if (list && !blank(i - 1) && /^[ \t]{2,}/.test(raw)) { list.items[list.items.length - 1].html += " " + inline(line); continue; }
    closeList();

    // headings
    let h = null;
    if (/^#{1,6}\s/.test(line)) h = line.replace(/^#+\s*/, "");
    else if (/^\*\*[^*]+\*\*:?$/.test(line)) h = line.replace(/:$/, "").replace(/^\*\*(.*)\*\*$/, "$1").replace(/:$/, "");
    else if (line.length <= 80 && /:$/.test(line) && !/^https?:/i.test(line)) h = line.replace(/:$/, "");
    else if (line.length <= 60 && !/[.!?,;…]$/.test(line) && /^[\p{Lu}\d]/u.test(line) && i < lines.length - 1 && isTitleBefore(i)) h = line;
    if (h !== null) { out.push(`<h4>${inline(h)}</h4>`); continue; }

    out.push(`<p>${labelled(line)}</p>`);
  }
  closeList();
  return out.join("");
}
