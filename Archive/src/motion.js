// Scroll motion for the whole page:
//  - clouds: soft cloud bands where a photo section meets the page (they melt into the page
//    colour, so there are no hard colour edges between sections) and slow drifting cloud puffs
//    inside the light sections; each layer drifts sideways and moves with the scroll (depth)
//  - text: headings rise word by word out of a mask, small headings and paragraphs follow;
//    every reveal plays when the text scrolls into view and reverses when it leaves, in both
//    scroll directions
//  - parallax on the photo sections and a soft scroll-out of the hero
// Only transform and opacity are animated (GPU friendly). Nothing moves for visitors who
// prefer reduced motion: the clouds are then still pictures and all text is simply shown.
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, SplitText);

const $$ = (s, r = document) => [...r.querySelectorAll(s)];
// Absolute from the site root: the cloud bands use this inside a CSS variable (--img:url(...)), and a relative
// url() there resolves against the built stylesheet in /assets/, so it pointed at /assets/img/... (404) in production.
const IMG = (n) => `${import.meta.env.BASE_URL}img/clouds/${n}.webp`;

// where the cloud bands go: [section selector, edge]
// (client feedback, 3rd edition: no clouds at the bottom of the hero; the team and stories are light sections now)
const SEAMS = [
  ["#start", "top"],
];
// light sections that get a drifting cloud puff: [selector, side, top %, image]
const PUFFS = [
  // mist drifts sit in the open space at the top of a section (not behind text)
  ["#find", "right", 2, "cloud-puff-1"],
  ["#why", "right", 1, "cloud-puff-2"],
  ["#support", "left", 2, "cloud-puff-1"],
  ["#blog", "right", 1, "cloud-puff-2"],
];

function seam(section, edge) {
  const el = document.createElement("div");
  el.className = `seam seam--${edge}`;
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<div class="seam__flip">
      <div class="seam__depth seam__depth--back"><div class="seam__layer" style="--img:url(${IMG("cloud-band-2")})"></div></div>
      <div class="seam__depth seam__depth--front"><div class="seam__layer" style="--img:url(${IMG("cloud-band-1")})"></div></div>
    </div>`;
  section.append(el);
  return el;
}

function puff(section, side, top, img) {
  const el = document.createElement("div");
  el.className = `puff puff--${side}`;
  el.setAttribute("aria-hidden", "true");
  el.style.top = top + "%";
  el.innerHTML = `<div class="puff__drift"><img src="${IMG(img)}" alt="" loading="lazy" decoding="async" /></div>`;
  section.classList.add("has-puff");
  section.prepend(el);
  return el;
}

// Reveals wait for the loading screen to go away (also after a reload): main.js calls motionReady()
// when it fades the loader out; then the intro plays and whatever is on screen animates in.
let readyResolve;
const ready = new Promise((r) => { readyResolve = r; });
export function motionReady() { readyResolve(); }

// The loading screen lifts away like a cloud bank (its cloud edge sweeps up over the photo);
// the intro starts as it begins to move.
export function hideLoader(reduced) {
  const l = document.querySelector(".loader");
  const done = () => { document.body.classList.add("loaded"); motionReady(); };
  if (!l || reduced) { l?.classList.add("is-static"); done(); return; }
  gsap.timeline({ onComplete: () => l.classList.add("is-static") })
    .to(".loader__bar i", { scaleX: 1, duration: 0.45, ease: "power2.out" })
    // the mist parts to both sides, then the whole screen lifts away
    .to(".loader__mist i:first-child", { xPercent: -95, opacity: 0, duration: 1.4, ease: "power2.inOut" }, "-=0.1")
    .to(".loader__mist i:last-child", { xPercent: 95, opacity: 0, duration: 1.4, ease: "power2.inOut" }, "<")
    .to(".loader__inner", { y: -36, opacity: 0, duration: 0.6, ease: "power3.in" }, "<0.15")
    .to(l, { yPercent: -100, duration: 1.5, ease: "expo.inOut" }, "-=0.35")
    .add(done, "-=0.8"); // intro starts as the cloud bank clears the title
}

// run the CSS drift only while a cloud is on screen (saves the GPU when it is not)
function liveWhileVisible(el) {
  ScrollTrigger.create({ trigger: el, start: "top bottom", end: "bottom top", toggleClass: { targets: el, className: "is-live" } });
}

// decode the cloud pictures in the background before they are needed (no decode stutter while scrolling)
function preloadClouds() {
  const names = ["cloud-band-1", "cloud-band-2", "cloud-puff-1", "cloud-puff-2"];
  const go = () => names.forEach((n) => { const i = new Image(); i.src = IMG(n); i.decode?.().catch(() => {}); });
  "requestIdleCallback" in window ? requestIdleCallback(go, { timeout: 1500 }) : setTimeout(go, 300);
}

export function initMotion({ reduced }) {
  preloadClouds();
  if (!reduced) document.documentElement.classList.add("intro-wait"); // hero parts wait hidden for the intro
  // ---------- clouds (also shown, without motion, for reduced motion) ----------
  const seams = SEAMS.map(([sel, edge]) => document.querySelector(sel) && seam(document.querySelector(sel), edge)).filter(Boolean);
  const puffs = PUFFS.map(([sel, ...a]) => document.querySelector(sel) && puff(document.querySelector(sel), ...a)).filter(Boolean);
  document.body.classList.add("has-clouds");
  if (reduced) return;
  document.body.classList.add("has-motion");

  ScrollTrigger.config({ ignoreMobileResize: true });
  // pictures further down load lazily and make the page taller: re-measure every trigger then,
  // so each reveal fires at the right place on the very first scroll too
  let lastH = 0, refreshTimer;
  new ResizeObserver(() => {
    const h = document.documentElement.scrollHeight;
    if (Math.abs(h - lastH) < 2) return;
    lastH = h;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 150);
  }).observe(document.querySelector("main") || document.body);

  // cloud depth: the back layer moves less than the front one, both against the scroll
  seams.forEach((s) => {
    liveWhileVisible(s);
    const st = { trigger: s, start: "top bottom", end: "bottom top", scrub: 1.2 };
    // inside the (mirrored for top bands) seam the layers only rise: the dense edge never leaves the section edge
    // the hero cloud rises less, so it stays close to the values row under it
    const k = s.closest("#hero") ? 0.35 : 1;
    gsap.fromTo(s.querySelector(".seam__depth--back"), { yPercent: 0 }, { yPercent: -16 * k, ease: "none", scrollTrigger: st });
    gsap.fromTo(s.querySelector(".seam__depth--front"), { yPercent: 0 }, { yPercent: -28 * k, ease: "none", scrollTrigger: { ...st } });
  });
  puffs.forEach((p) => {
    liveWhileVisible(p);
    gsap.fromTo(p, { yPercent: 25 }, { yPercent: -35, ease: "none", scrollTrigger: { trigger: p.parentElement, start: "top bottom", end: "bottom top", scrub: 1.5 } });
  });

  // ---------- hero: copy drifts up and fades, photo sinks slowly, clouds rise ----------
  const hero = document.querySelector("#hero");
  if (hero) {
    const st = { trigger: hero, start: "top top", end: "bottom top", scrub: 1 };
    gsap.to(".hero__copy", { yPercent: -38, opacity: 0, ease: "none", scrollTrigger: st });
    gsap.to(".hero__slides", { yPercent: 14, ease: "none", scrollTrigger: { ...st } });
    gsap.to([".hero__controls", ".hero__caption"], { opacity: 0, y: -30, ease: "none", scrollTrigger: { ...st, end: "40% top" } });
  }

  // ---------- photo sections: background moves slower than the page ----------
  $$(".closing__bg, .why__band-img").forEach((bg) => {
    gsap.fromTo(bg, { yPercent: -8 }, { yPercent: 8, ease: "none", scrollTrigger: { trigger: bg.parentElement, start: "top bottom", end: "bottom top", scrub: 1 } });
  });

  // ---------- text ----------
  // play when it scrolls into view (either direction), reverse when it leaves (either direction)
  // the reset waits until the whole section has left the screen (some headings are sticky and stay visible)
  const textTrigger = (el, start = "top 88%") => ({ trigger: el, start, endTrigger: el.closest("section") || el, end: "bottom top", toggleActions: "play reverse play reverse" });
  const notIn = (el) => !el.closest(".hero, .drawer, .chat, dialog, .dd, .mobile-menu, .footer, .crew");

  ready.then(() => playIntro(seams, puffs));

  // Text is split and hidden right away (under the loading screen); its scroll triggers only start
  // once the loader clears, so text on screen after a (re)load rises in visibly instead of flashing.
  let isReady = false;
  const triggers = new Map(); // element -> its ScrollTrigger (replaced when the text is split again on resize)
  const pending = new Map();  // element -> [tween, start] waiting for the loader
  const attach = (el, tween, start) => {
    triggers.get(el)?.kill();
    triggers.set(el, ScrollTrigger.create({ ...textTrigger(el, start), animation: tween }));
  };
  const textAnim = (el, tween, start) => {
    if (isReady) attach(el, tween, start);
    else pending.set(el, [tween, start]);
    return tween;
  };
  ready.then(() => {
    isReady = true;
    pending.forEach(([tween, start], el) => attach(el, tween, start));
    pending.clear();
    ScrollTrigger.refresh();
  });

  document.fonts.ready.then(() => {
    // headings: words rise out of line masks
    $$("main h2").filter(notIn).forEach((h) => {
      SplitText.create(h, {
        type: "lines,words", mask: "lines", linesClass: "st-line", wordsClass: "st-word", autoSplit: true,
        onSplit: (self) => textAnim(h, gsap.from(self.words, { yPercent: 115, rotate: 2, duration: 1.15, ease: "expo.out", stagger: 0.05, paused: true })),
      });
    });
    // small headings above the titles: letters fade in from the left
    $$("main .eyebrow").filter(notIn).forEach((eb) => {
      const e = document.createElement("span");
      e.className = "eyebrow__t";
      e.append(...eb.childNodes);
      eb.append(e);
      SplitText.create(e, {
        type: "words,chars", wordsClass: "st-word", charsClass: "st-char", autoSplit: true,
        onSplit: (self) => textAnim(e, gsap.from(self.chars, { opacity: 0, x: -10, duration: 0.6, ease: "power2.out", stagger: 0.025, paused: true }), "top 90%"),
      });
    });
    // paragraphs: line by line
    $$("main .lede, main .section-head p:not(.eyebrow), main .craft p:not(.eyebrow), main .closing p:not(.eyebrow)").filter(notIn).forEach((p) => {
      SplitText.create(p, {
        type: "lines", mask: "lines", linesClass: "st-pline", autoSplit: true,
        onSplit: (self) => textAnim(p, gsap.from(self.lines, { yPercent: 100, opacity: 0, duration: 1, ease: "expo.out", stagger: 0.09, delay: 0.12, paused: true })),
      });
    });
    ScrollTrigger.refresh();
  });
}

// Intro when the loading screen fades: hero title rises word by word, clouds rise from below,
// the photo settles and the values row comes up. Only when the page opens at (or near) the top;
// further down the page the on-screen reveals play instead.
function playIntro(seams, puffs) {
  const hero = document.querySelector("#hero");
  const root = document.documentElement;
  if (!hero || scrollY > hero.offsetHeight * 0.5) { root.classList.remove("intro-wait"); return; } // reloaded further down: just show the hero
  const tl = gsap.timeline({ defaults: { ease: "expo.out" }, onStart: () => root.classList.remove("intro-wait") });
  const title = document.querySelector("#hero-title");
  if (title) {
    const split = SplitText.create(title, { type: "lines,words", mask: "lines", linesClass: "st-line st-line--hero", wordsClass: "st-word" });
    tl.from(split.words, { yPercent: 115, rotate: 3, duration: 1.5, stagger: 0.09 }, 0.15);
  }
  const eb = hero.querySelector(".eyebrow");
  if (eb) {
    const chars = SplitText.create(eb, { type: "words,chars", wordsClass: "st-word", charsClass: "st-char" }).chars;
    tl.from(chars, { opacity: 0, x: -12, duration: 0.7, ease: "power2.out", stagger: 0.03 }, 0.05);
  }
  tl.from(".hero__slides", { scale: 1.12, duration: 2.6, ease: "power2.out" }, 0)
    .from(hero.querySelectorAll(".seam__flip"), { yPercent: 55, opacity: 0, duration: 2.2, ease: "power3.out" }, 0.1)
    .from(".hero__values li", { y: 34, opacity: 0, duration: 1.1, stagger: 0.1 }, 0.55)
    .from([".hero__controls", ".hero__caption"], { opacity: 0, y: 14, duration: 1, ease: "power2.out" }, 1)
    .from(puffs.filter((p) => p.getBoundingClientRect().top < innerHeight), { opacity: 0, duration: 1.6, ease: "power1.out" }, 0.4);
}

// Cards, images and other blocks: fade up when they enter (either direction), reset when they leave.
// Created once the loading screen has gone, so after a reload the ones on screen animate in too.
export function initReveals(els) {
  els.forEach((el) => el.classList.add("rv"));
  ready.then(() => els.forEach((el) => {
    ScrollTrigger.create({
      trigger: el, start: "top 92%", end: "bottom top",
      onEnter: () => el.classList.add("in"), onEnterBack: () => el.classList.add("in"),
      onLeave: () => el.classList.remove("in"), onLeaveBack: () => el.classList.remove("in"),
    });
  }));
}
