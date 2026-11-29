// Page effects (trial): a gentle effect over the whole page that reacts to the mouse / touch.
//   snow     (default) snowflakes fall across the screen at different depths, swaying and turning;
//            the mouse blows nearby flakes away like wind, a click (or tap) sends a gust
//   bubbles  clear water bubbles rise from the bottom and wobble; touching one with the mouse pops it,
//            a click (or tap) pops the bubbles around it; new bubbles keep rising
//   off      nothing
// Try them with ?effect=snow | bubbles | off in the address (the choice is remembered in this browser).
// The default for everyone is DEFAULT below; to remove the effect, delete `initEffects()` in main.js.
// Off for visitors who prefer reduced motion; paused while the browser tab is hidden. One canvas, sprites only.
import gsap from "gsap";

const DEFAULT = "snow";
const KEY = "crest-effect";

function chosen() {
  const q = new URLSearchParams(location.search).get("effect");
  try {
    if (q) localStorage.setItem(KEY, q);
    return q || localStorage.getItem(KEY) || DEFAULT;
  } catch {
    return q || DEFAULT;
  }
}

// a six-armed snow crystal with small branches; white with a soft icy glow (shows on light and dark)
function flakeSprite(variant) {
  const S = 96, c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d");
  g.translate(S / 2, S / 2);
  g.lineCap = "round";
  const arm = S * 0.36;
  const drawArms = () => {
    for (let k = 0; k < 6; k++) {
      g.save();
      g.rotate((k * Math.PI) / 3);
      g.beginPath();
      g.moveTo(0, 0); g.lineTo(0, -arm);
      const br = [[0.42, 0.34 + variant * 0.05], [0.7, 0.22 + variant * 0.04]];
      br.forEach(([at, len]) => {
        const y = -arm * at, l = arm * len;
        g.moveTo(0, y); g.lineTo(-l * 0.8, y - l * 0.75);
        g.moveTo(0, y); g.lineTo(l * 0.8, y - l * 0.75);
      });
      if (variant === 2) { g.moveTo(-arm * 0.12, -arm * 0.18); g.lineTo(arm * 0.12, -arm * 0.18); }
      g.stroke();
      g.restore();
    }
  };
  g.strokeStyle = "rgba(110,145,190,.55)"; g.lineWidth = S * 0.075; g.shadowColor = "rgba(90,130,190,.6)"; g.shadowBlur = S * 0.08; drawArms();
  g.shadowBlur = 0; g.strokeStyle = "#fff"; g.lineWidth = S * 0.04; drawArms();
  g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, S * 0.05, 0, Math.PI * 2); g.fill();
  return c;
}

// a soft round snow dot (for the far-away flakes)
function dotSprite() {
  const S = 32, c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d"), grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(0.45, "rgba(255,255,255,.95)"); grad.addColorStop(0.7, "rgba(140,165,200,.45)"); grad.addColorStop(1, "rgba(140,165,200,0)");
  g.fillStyle = grad; g.fillRect(0, 0, S, S);
  return c;
}

// a clear water bubble: glassy rim, faint blue tint, rainbow shimmer, white shine
function bubbleSprite() {
  const S = 128, c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d"), r = S / 2 - 4, cx = S / 2;
  const body = g.createRadialGradient(cx, cx, r * 0.55, cx, cx, r);
  body.addColorStop(0, "rgba(200,230,255,.04)"); body.addColorStop(0.82, "rgba(170,215,255,.16)"); body.addColorStop(1, "rgba(255,255,255,.55)");
  g.fillStyle = body; g.beginPath(); g.arc(cx, cx, r, 0, Math.PI * 2); g.fill();
  g.lineWidth = 2.2; g.strokeStyle = "rgba(70,110,170,.45)"; g.stroke();
  g.lineWidth = 1.4; g.strokeStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.arc(cx, cx, r - 1.5, 0, Math.PI * 2); g.stroke();
  const sh = g.createLinearGradient(0, 0, S, S);
  sh.addColorStop(0, "rgba(255,170,220,.25)"); sh.addColorStop(0.5, "rgba(150,230,255,.18)"); sh.addColorStop(1, "rgba(255,230,150,.22)");
  g.lineWidth = 3; g.strokeStyle = sh; g.beginPath(); g.arc(cx, cx, r - 4, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.ellipse(cx - r * 0.38, cx - r * 0.42, r * 0.2, r * 0.11, -0.7, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(255,255,255,.6)"; g.beginPath(); g.arc(cx + r * 0.42, cx + r * 0.4, r * 0.06, 0, Math.PI * 2); g.fill();
  return c;
}

export function initEffects() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const mode = chosen();
  if (mode !== "snow" && mode !== "bubbles") return;

  const canvas = document.createElement("canvas");
  canvas.className = "page-fx";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  const touch = !matchMedia("(hover: hover) and (pointer: fine)").matches;
  let W = 0, H = 0;
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  addEventListener("resize", resize);

  const rnd = (a, b) => a + Math.random() * (b - a);
  const mouse = { x: -999, y: -999, vx: 0, vy: 0 };
  addEventListener("pointermove", (e) => {
    mouse.vx = e.clientX - mouse.x; mouse.vy = e.clientY - mouse.y;
    mouse.x = e.clientX; mouse.y = e.clientY;
  }, { passive: true });
  document.addEventListener("pointerleave", () => { mouse.x = mouse.y = -999; });

  const items = [], pops = [];
  // how many: depends on the screen size (fewer on phones)
  const area = W * H;
  const count = mode === "snow" ? Math.round(Math.min(110, Math.max(36, area / (touch ? 16000 : 13000)))) : Math.round(Math.min(32, Math.max(12, area / 48000)));

  // ---------- snow ----------
  const FLAKES = mode === "snow" ? [flakeSprite(0), flakeSprite(1), flakeSprite(2)] : null, DOT = mode === "snow" ? dotSprite() : null;
  const newFlake = (top = false) => {
    const depth = Math.random();                                    // 0 = far (small, slow), 1 = near (big, faster)
    return { x: rnd(0, W), y: top ? rnd(-60, -10) : rnd(-20, H), d: depth, r: 1.6 + depth * 7.5,
      vy: 0.35 + depth * 1.1, vx: 0, sway: rnd(0, 6.28), swaySpeed: rnd(0.6, 1.4), rot: rnd(0, 6.28), spin: rnd(-1, 1),
      img: depth > 0.35 ? FLAKES[(Math.random() * 3) | 0] : DOT, a: 0.55 + depth * 0.45 };
  };
  // ---------- bubbles ----------
  const BUBBLE = mode === "bubbles" ? bubbleSprite() : null;
  const newBubble = (bottom = false) => ({ x: rnd(0, W), y: bottom ? H + rnd(20, 160) : rnd(0, H + 100), r: rnd(7, 30),
    vy: rnd(-1.1, -0.35), vx: 0, wob: rnd(0, 6.28), a: 1 });

  for (let i = 0; i < count; i++) items.push(mode === "snow" ? newFlake() : newBubble());

  const pop = (b) => { pops.push({ x: b.x, y: b.y, r: b.r, life: 0 }); Object.assign(b, newBubble(true)); };

  addEventListener("pointerdown", (e) => {
    const x = e.clientX, y = e.clientY;
    if (mode === "snow") {
      // a gust: flakes around the click fly outwards
      items.forEach((f) => { const dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy); if (d < 240) { const k = (1 - d / 240) * 9; f.vx += (dx / (d || 1)) * k; f.y += (dy / (d || 1)) * k * 0.6; } });
    } else {
      items.forEach((b) => { if (Math.hypot(b.x - x, b.y - y) < b.r + 90) pop(b); });
    }
  });

  gsap.ticker.add((time, deltaMs) => {
    if (document.hidden) return;
    const f = Math.min(deltaMs, 50) / (1000 / 60);                 // the same speed at any refresh rate
    ctx.clearRect(0, 0, W, H);
    const moving = Math.abs(mouse.vx) + Math.abs(mouse.vy);
    mouse.vx *= 0.85; mouse.vy *= 0.85;

    if (mode === "snow") {
      for (const p of items) {
        // the mouse pushes nearby flakes away like a breath of wind
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy), R = 120;
        if (d < R) { const k = (1 - d / R) * (0.9 + Math.min(moving, 40) * 0.06); p.vx += (dx / (d || 1)) * k * 0.6; p.y += (dy / (d || 1)) * k * 0.6; }
        p.vx *= Math.pow(0.95, f);
        p.sway += 0.016 * p.swaySpeed * f; p.rot += p.spin * 0.01 * f;
        p.x += (p.vx + Math.sin(p.sway) * (0.3 + p.d * 0.5)) * f;
        p.y += p.vy * f;
        if (p.y > H + 20 || p.x < -40 || p.x > W + 40) Object.assign(p, newFlake(true));
        ctx.globalAlpha = p.a;
        if (p.img === DOT) ctx.drawImage(DOT, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
        else { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.drawImage(p.img, -p.r, -p.r, p.r * 2, p.r * 2); ctx.restore(); }
      }
    } else {
      for (const b of items) {
        // touching a bubble with the mouse pops it
        if (Math.hypot(b.x - mouse.x, b.y - mouse.y) < b.r + 4) { pop(b); continue; }
        b.wob += 0.03 * f;
        b.x += (b.vx + Math.sin(b.wob) * 0.4) * f; b.y += b.vy * f;
        if (b.y < -b.r - 20) Object.assign(b, newBubble(true));
        const sq = 1 + Math.sin(b.wob * 1.7) * 0.04;
        ctx.globalAlpha = Math.min(1, (H + 40 - b.y) / 120);         // fade in at the bottom
        ctx.drawImage(BUBBLE, b.x - b.r * sq, b.y - b.r / sq, b.r * 2 * sq, (b.r * 2) / sq);
      }
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i];
        p.life += deltaMs / 1000;
        const t = p.life / 0.3;
        if (t >= 1) { pops.splice(i, 1); continue; }
        const r = p.r * (1 + t * 0.7);
        ctx.globalAlpha = 1 - t;
        ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(110,150,205,.85)";
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.95)";
        for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.28; ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * r * 1.3, p.y + Math.sin(a) * r * 1.3, 1.5, 0, 6.28); ctx.fill(); }
      }
    }
    ctx.globalAlpha = 1;
  });
}
