/* A gift, a film and a message.
   The page asks who is opening the gift. The name stays in the browser,
   unless they send the gift on: then it signs the new link.
   ?message=May%20it%20be%20bright   optional: your own message instead of a random one
                                     (%0A starts a new line)
   ?from=Ada                         optional: who signs the message
   ?name=Ada                         optional: the page greets Ada without asking */
"use strict";

const SENDER = "vani"; // signs the message: "from vani". Empty for no signature.

// One of these is picked at random for every visit. Add, change or remove lines freely.
const MESSAGES = [
  "May your year be full of light, warmth and small wonders.",
  "May the best days of your life so far be the ones that are on their way.",
  "Twelve new chapters, all blank. I can't wait to read what you write.",
  "May you laugh more than you planned and worry less than you used to.",
  "I hope this year surprises you, in all the good ways.",
  "May every door you knock on open, and lead somewhere even better.",
  "Here's to slow mornings, good news and people who feel like home.",
  "May your coffee stay hot, your battery full and your heart light.",
  "Whatever you wished for tonight, I hope it is already looking for you.",
  "May you find the courage to begin, and the patience to watch it grow.",
  "Leave the heavy things in last year. You won't need them where you're going.",
  "I hope you get everything you worked for, and a little you never expected.",
  "May this be the year you look back on and smile.",
  "365 fresh days. May most of them be kind and a few of them be unforgettable.",
  "May your dreams get bigger and your doubts get quieter.",
  "Health, peace and a reason to celebrate every month. You deserve all three.",
  "The world is brighter with you in it. Keep shining this year.",
  "May the road be good to you, and the company even better.",
  "I hope you dance, travel, rest and say yes to what makes you happy.",
  "Thank you for being you. May the new year be just as wonderful.",
];
const MAX_NAME = 40;
const MAX_MESSAGE = 280;

const $ = (id) => document.getElementById(id);
const [sky, intro, gift, film, video, resume, statusText, card, replay, light] =
  ["sky", "intro", "gift", "film", "video", "resume", "status", "card", "replay", "light"].map($);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/* ------------------------------------------------------------ whose gift it is */
const params = new URLSearchParams(location.search);

/** Plain text only: no control characters, no hidden direction changes, a sensible length. */
function clean(text, max) {
  const plain = (text || "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const letters = [...plain];
  return letters.length > max ? letters.slice(0, max - 1).join("").trimEnd() + "…" : plain;
}


/** A random message that this browser has not shown yet. After the last one it starts over. */
function pickMessage() {
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem("seen")) || []; } catch { /* private window */ }
  let left = MESSAGES.filter((m) => !seen.includes(m));
  if (!left.length) {
    left = MESSAGES.filter((m) => m !== seen.at(-1)); // never the same one twice in a row
    seen = [];
  }
  const m = left[Math.floor(Math.random() * left.length)] ?? "";
  try { localStorage.setItem("seen", JSON.stringify([...seen, m])); } catch { /* same */ }
  return m;
}

const message = clean(params.get("message"), MAX_MESSAGE) || pickMessage();
/** A name on one line. Marks that print nothing are no name: they would leave an empty signature. */
function cleanName(text) {
  const plain = clean((text || "").normalize("NFC"), MAX_NAME).replace(/\n/g, " ");
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(plain) ? plain : "";
}

const ask = $("ask"), who = $("who");
let name = "";

/** Once there is a name the greeting takes the place of the question. */
function greet(text) {
  name = cleanName(text);
  if (!name) return false;
  $("intro-name").textContent = `Happy New Year, ${name}`;
  $("card-name").textContent = `${name},`;
  $("intro-name").hidden = $("card-name").hidden = $("hint").hidden = false;
  ask.hidden = true;
  document.title = `Happy New Year, ${name}`;
  return true;
}

function askAgain() {
  who.focus();
  ask.classList.remove("nudge");
  void ask.offsetWidth; // lets the same animation run again
  ask.classList.add("nudge");
}

greet(params.get("name"));
$("card-message").textContent = message;
// The plain address is always signed by SENDER. Only a link made with "Send to a friend" carries
// another name, and whoever opens that one can pass it on in turn, signed with their own.
const from = cleanName(params.get("from")) || SENDER;
$("card-from").textContent = from && `from ${from}`;
$("card-from").hidden = !from;
$("card-message").classList.toggle("long", message.length > 130 || message.split("\n").length > 4);

/* ------------------------------------------------------------ snow, made of letters */
const ctx = sky.getContext("2d");
const FONT = '"JetBrains Mono NL", ui-monospace, Menlo, Consolas, monospace';
let W = 0, H = 0, flakes = [], box = { x: 0, y: 0, r: 1 };

function flake(anywhere) {
  const near = Math.random() ** 2.2; // most of the snow is far away
  return {
    x: Math.random() * W,
    y: anywhere ? Math.random() * H : -20,
    near,
    speed: 12 + 34 * near,
    size: 7 + 12 * near,
    alpha: 0.16 + 0.5 * near,
    phase: Math.random() * 6.28,
    letter: near > 0.35 ? "*" : near > 0.1 ? "+" : ".",
  };
}

function measure() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const resized = sky.clientWidth !== W;
  // the size on the page, not innerHeight: that one shrinks while the keyboard of a phone is open
  W = sky.clientWidth;
  H = sky.clientHeight;
  sky.width = W * dpr;
  sky.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (resized || !flakes.length) {
    flakes = Array.from({ length: Math.min(130, Math.round((W * H) / 5200)) }, () => flake(true));
  }
  locate();
}

/** Where the gift is on the canvas. A phone can move the page while someone types. */
function locate() {
  const b = gift.getBoundingClientRect(), s = sky.getBoundingClientRect();
  const x = b.left - s.left + b.width / 2, y = b.top - s.top + b.height / 2;
  if (x === box.x && y === box.y && b.width / 2 === box.r) return;
  box = { x, y, r: b.width / 2 };
  light.style.setProperty("--x", `${box.x}px`);
  light.style.setProperty("--y", `${box.y}px`);
}

function snow(t, dt) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#cdd8f5";
  flakes.forEach((f, i) => {
    f.y += f.speed * dt;
    if (f.y > H + 20) f = flakes[i] = flake(false);
    ctx.globalAlpha = f.alpha;
    ctx.font = `700 ${f.size}px ${FONT}`;
    ctx.fillText(f.letter, f.x + Math.sin(t * 0.5 + f.phase) * (6 + 14 * f.near), f.y);
  });
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------ the gift: 3D, then letters
   One ray for every letter, against two boxes (the gift and its lid) and a bow. */
const PAPER = { ink: [226, 34, 48], set: "#%&8B$=E+:-" };
const RIBBON = { ink: [255, 196, 96], set: "@HX#N*+=" };
const GLOW = { ink: [255, 236, 190], set: "@@O0" };
const PITCH = 0.3, SEAM = 0.2;
const LAMP = [-0.42, 0.62, 0.66];
const COLUMNS = 46;
const bloom = document.createElement("canvas");
const bloomCtx = bloom.getContext("2d");

/** Where a ray enters a box centred at the origin: the distance and the side it hits. */
function hitBox(o, d, half) {
  let near = -1e9, far = 1e9, axis = 0;
  for (let i = 0; i < 3; i++) {
    const k = 1 / (d[i] || 1e-9);
    const a = (-Math.sign(k) * half[i] - o[i]) * k;
    const b = (Math.sign(k) * half[i] - o[i]) * k;
    if (a > near) { near = a; axis = i; }
    far = Math.min(far, b);
  }
  if (near > far) return null;
  const n = [0, 0, 0];
  n[axis] = -Math.sign(d[axis]);
  return { s: near, n, p: o.map((v, i) => v + d[i] * near) };
}

function hitBall(o, d, half) {
  const a = o.map((v, i) => v / half[i]), b = d.map((v, i) => v / half[i]);
  const A = b[0] ** 2 + b[1] ** 2 + b[2] ** 2;
  const B = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const D = B * B - A * (a[0] ** 2 + a[1] ** 2 + a[2] ** 2 - 1);
  if (D < 0) return null;
  const s = (-B - Math.sqrt(D)) / A;
  const p = o.map((v, i) => v + d[i] * s);
  const n = p.map((v, i) => v / half[i] ** 2);
  const l = Math.hypot(...n);
  return { s, p, n: n.map((v) => v / l) };
}

const turnY = (v, c, s) => [c * v[0] - s * v[2], v[1], s * v[0] + c * v[2]];
const turnZ = (v, c, s) => [c * v[0] + s * v[1], -s * v[0] + c * v[1], v[2]];

function drawGift(t, open, fade) {
  const { x: cx, r } = box;
  const lift = open > 0 ? 2.6 * open ** 1.7 : 0;
  const tilt = open * 0.9;
  const cy = box.y + (calm.matches ? 0 : Math.sin(t * 1.1) * r * 0.025);
  const yaw = 0.62 + (calm.matches ? 0 : 0.42 * Math.sin(t * 0.45));
  const pulse = calm.matches ? 0.8 : 0.75 + 0.25 * Math.sin(t * 1.9);
  const unit = r / 1.1; // pixels for one unit of the scene
  const cw = (2 * r) / COLUMNS, ch = cw * 1.5;
  const [cp, sp, c, s] = [Math.cos(PITCH), Math.sin(PITCH), Math.cos(yaw), Math.sin(yaw)];
  const [ct, st] = [Math.cos(tilt), Math.sin(tilt)];
  const [cb, sb] = [Math.cos(0.5), Math.sin(0.5)];
  const d = turnY([0, -sp, -cp], c, s);
  const lamp = turnY(LAMP, c, s);

  // the halo behind it
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.1);
  const power = fade * (0.5 * pulse + 0.4 * open);
  halo.addColorStop(0, `rgba(255,178,84,${power})`);
  halo.addColorStop(0.35, `rgba(224,96,60,${power * 0.42})`);
  halo.addColorStop(1, "rgba(120,40,60,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  ctx.font = `700 ${ch * 0.98}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.globalAlpha = fade;
  const top = -Math.ceil((r * (1 + lift)) / ch), bottom = Math.ceil(r / ch);
  for (let row = top; row <= bottom; row++) {
    for (let col = 0; col < COLUMNS; col++) {
      const px = (col + 0.5) * cw - r, py = row * ch;
      const u = px / unit, v = -py / unit;
      const o = turnY([u, v * cp + 10 * sp, -v * sp + 10 * cp], c, s);
      let best = null, stuff = null, shine = 0;
      const take = (h, material, extra = 0) => {
        if (h && (!best || h.s < best.s)) { best = h; stuff = material; shine = extra; }
      };

      const body = hitBox([o[0], o[1] + 0.23, o[2]], d, [0.56, 0.41, 0.56]);
      if (body) {
        const { p, n } = body;
        if (n[1] > 0) take(body, GLOW, 1); // the open top: only light in there
        else {
          const across = Math.abs(n[0]) ? p[2] : p[0];
          take(body, Math.abs(across) < 0.115 ? RIBBON : PAPER, 1.5 * pulse * Math.exp((p[1] - 0.38) * 9));
        }
      }
      // everything on the lid flies away with it
      const lidY = SEAM + 0.12 + lift * 0.9;
      const lo = turnZ([o[0], o[1] - lidY, o[2]], ct, st), ld = turnZ(d, ct, st);
      const lid = hitBox(lo, ld, [0.65, 0.12, 0.65]);
      if (lid) {
        const { p, n } = lid;
        const tied = n[1] ? Math.min(Math.abs(p[0]), Math.abs(p[2])) : Math.abs(n[0]) ? Math.abs(p[2]) : Math.abs(p[0]);
        take(lid, tied < 0.115 ? RIBBON : PAPER, n[1] ? 0 : 0.1);
      }
      for (const side of [-1, 1]) {
        // each loop always faces us, so the bow reads from every angle; its middle is dark, like a loop
        const at = turnY([lo[0], lo[1] - 0.33, lo[2]], c, -s), dir = turnY(ld, c, -s);
        const loop = hitBall(turnZ([at[0] - side * 0.27, at[1], at[2]], cb, side * sb), turnZ(dir, cb, side * sb), [0.3, 0.17, 0.12]);
        if (loop) {
          const hole = Math.hypot((loop.p[0] - side * 0.03) / 0.17, loop.p[1] / 0.075) < 1;
          take({ ...loop, n: turnY(loop.n, c, s) }, RIBBON, hole ? -0.6 : 0.2);
        }
      }
      take(hitBall([lo[0], lo[1] - 0.2, lo[2]], ld, [0.12, 0.11, 0.15]), RIBBON, 0.45);
      if (!best) continue;

      const facing = Math.max(0, best.n[0] * lamp[0] + best.n[1] * lamp[1] + best.n[2] * lamp[2]);
      const sparkle = Math.sin(col * 12.9 + row * 78.2 + Math.floor(t * 2.2 + col * 0.37) * 3.1);
      const b = Math.min(1.35, 0.24 + 0.8 * facing + shine + 0.07 * sparkle + open * 0.25);
      const { ink, set } = stuff;
      const k = Math.min(set.length - 1, Math.max(0, Math.floor((1 - b) * set.length)));
      const warm = Math.min(0.8, Math.max(0, shine) * 0.6 + Math.max(0, b - 1));
      ctx.fillStyle = `rgb(${ink.map((q, i) => Math.round(Math.min(255, q * Math.min(b + 0.12, 1.1) * (1 - warm) + [255, 226, 160][i] * warm))).join()})`;
      ctx.fillText(set[k], cx + px, cy + py);
    }
  }

  // the bloom: a tiny copy of the gift, stretched back over it
  const dpr = sky.width / W, side = r * 2.8;
  bloom.width = bloom.height = 40;
  bloomCtx.imageSmoothingQuality = "high";
  bloomCtx.drawImage(sky, (cx - side / 2) * dpr, (cy - side / 2) * dpr, side * dpr, side * dpr, 0, 0, 40, 40);
  const edge = bloomCtx.createRadialGradient(20, 20, 9, 20, 20, 20); // round, so no corner shows
  edge.addColorStop(0, "#000");
  edge.addColorStop(1, "transparent");
  bloomCtx.globalCompositeOperation = "destination-in";
  bloomCtx.fillStyle = edge;
  bloomCtx.fillRect(0, 0, 40, 40);
  bloomCtx.globalCompositeOperation = "source-over";
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.75 * fade;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bloom, cx - side / 2, cy - side / 2, side, side);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------ the letters that fly out */
let sparks = [];

function burst() {
  const { x, y, r } = box;
  sparks = Array.from({ length: 170 }, () => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
    const v = r * (1.6 + 4.2 * Math.random());
    return {
      x: x + (Math.random() - 0.5) * r * 0.8, y: y - r * 0.1,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      size: 9 + Math.random() * 13,
      letter: "HAPPYNEWYEAR*+@#"[Math.floor(Math.random() * 16)],
      ink: Math.random() < 0.72 ? "#ffd68c" : Math.random() < 0.5 ? "#ff6b66" : "#ffffff",
      late: Math.random() * 0.35,
    };
  });
}

function drawSparks(dt, age, r) {
  ctx.textAlign = "center";
  for (const p of sparks) {
    if (age < p.late) continue;
    p.vy += r * 2.6 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    ctx.fillStyle = p.ink;
    ctx.globalAlpha = Math.max(0, Math.min(1, 2.4 - (age - p.late) * 1.4));
    ctx.font = `700 ${p.size}px ${FONT}`;
    ctx.fillText(p.letter, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------ fireworks, when the film ends
   Four rockets, made of letters like everything else. Places are relative to the film. */
const fwCanvas = $("fireworks"), fw = fwCanvas.getContext("2d");
const FLIGHT = 0.75, BLAZE = 2.6; // seconds to climb, seconds to burn
const ROCKETS = [
  { at: 0.5, x: -0.29, y: 0.2, size: 0.3, ink: "#ffc864" },
  { at: 1.3, x: 0.3, y: 0.15, size: 0.32, ink: "#ff6a72" },
  { at: 2.1, x: -0.2, y: 0.34, size: 0.26, ink: "#7fb2ff" },
  { at: 3.0, x: 0.06, y: 0.17, size: 0.46, ink: "#ffdf9e" },
];
let show = null; // the sparks of the running show, or nothing
const sprites = new Map();

/** A glowing letter, painted once and then only copied. */
function sprite(letter, ink) {
  const key = letter + ink;
  if (!sprites.has(key)) {
    const s = document.createElement("canvas"), c = s.getContext("2d");
    s.width = s.height = 64;
    c.font = `700 30px ${FONT}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = c.shadowColor = ink;
    c.shadowBlur = 16;
    c.fillText(letter, 32, 32);
    c.fillText(letter, 32, 32);
    sprites.set(key, s);
  }
  return sprites.get(key);
}

function sizeFireworks() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  fwCanvas.width = W * dpr;
  fwCanvas.height = H * dpr;
  fw.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/* Their sound is made here, softly, from filtered noise. It starts when the film and its music
   are over, and stops as soon as the film plays again. */
const VOLUME = 0.9;
let audio = null, speaker = null;

/** Browsers only allow sound after a tap, so this runs inside one. */
function unlockSound() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume().catch(() => {});
  } catch { /* no sound: the fireworks are still there to see */ }
}

function soundFireworks(ctx, out, from) {
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const puff = (at, type, hz, end, loud, long) => {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = noise;
    filter.type = type;
    filter.frequency.setValueAtTime(hz, at);
    filter.frequency.exponentialRampToValueAtTime(end, at + long);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(loud, at + Math.min(0.012, long / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    source.connect(filter).connect(gain).connect(out);
    source.start(at, Math.random() * 0.5, long + 0.05);
  };
  for (const { at, size } of ROCKETS) {
    const bang = from + at + FLIGHT, loud = 0.55 + size;
    puff(from + at, "bandpass", 500, 1900, 0.05, FLIGHT); // the climb
    puff(bang, "lowpass", 1500, 90, loud, 1.1); // the boom, and its echo
    puff(bang + 0.22, "lowpass", 700, 70, loud * 0.3, 1.2);
    for (let i = 0; i < 26; i++) { // the crackle
      const late = 0.25 + Math.random() * 1.3;
      puff(bang + late, "highpass", 2600, 3200, 0.07 * (1.7 - late) * Math.random() + 0.002, 0.035);
    }
  }
}

function hush() {
  if (!speaker) return;
  speaker.gain.setTargetAtTime(0, audio.currentTime, 0.04);
  const old = speaker;
  speaker = null;
  setTimeout(() => old.disconnect(), 300);
}

function startFireworks() {
  if (calm.matches) return;
  if (audio?.state === "running") {
    speaker = audio.createGain();
    speaker.gain.value = VOLUME;
    speaker.connect(audio.destination);
    soundFireworks(audio, speaker, audio.currentTime);
  }
  sizeFireworks();
  const sparks = ROCKETS.map((rocket) => Array.from({ length: Math.round(230 * rocket.size) + 30 }, () => {
    const up = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - up * up);
    const v = 0.86 + 0.2 * Math.random(); // a hollow ball of light, seen from the front
    return {
      x: Math.cos(a) * r * v, y: up * v, life: BLAZE * (0.65 + 0.35 * Math.random()), phase: Math.random() * 6.283,
      letter: "@*+#$%&o"[Math.floor(Math.random() * 8)], ink: Math.random() < 0.16 ? "#ffffff" : rocket.ink,
    };
  }));
  show = { start: performance.now(), sparks };
}

function stopFireworks() {
  hush();
  show = null;
  fw.clearRect(0, 0, W, H);
}

function drawFireworks(now) {
  const t = (now - show.start) / 1000;
  if (t > ROCKETS.at(-1).at + FLIGHT + BLAZE) return stopFireworks();
  const v = video.getBoundingClientRect(), s = fwCanvas.getBoundingClientRect();
  const f = { left: v.left - s.left, top: v.top - s.top, width: v.width, height: v.height };
  const mid = f.left + f.width / 2;
  // a big screen has room for them beside the film too
  const span = H > 520 ? Math.min(W, f.width * 1.8) : f.width;
  const put = (letter, ink, x, y, size, alpha) => {
    if (alpha < 0.02) return;
    fw.globalAlpha = Math.min(1, alpha);
    fw.drawImage(sprite(letter, ink), x - size, y - size, size * 2, size * 2);
  };
  fw.clearRect(0, 0, W, H);
  fw.globalCompositeOperation = "lighter";
  ROCKETS.forEach((rocket, i) => {
    const age = t - rocket.at;
    if (age < 0 || age > FLIGHT + BLAZE) return;
    const cx = mid + rocket.x * span, cy = f.top + rocket.y * f.height;
    const ground = f.top + 0.6 * f.height, unit = f.width / 45;
    for (let k = 0; k < 14; k++) { // the climb, with its tail
      const s = (age - k * 0.022) / FLIGHT;
      if (s < 0 || s > 1) continue;
      const rise = 1 - (1 - s) ** 2;
      put(k ? "|" : "@", rocket.ink, cx + Math.sin(s * 9 + k) * 1.5, ground + (cy - ground) * rise, unit * (k ? 0.75 : 1.2), (1 - k / 14) * 0.8);
    }
    const lit = age - FLIGHT;
    if (lit < 0) return;
    const R = rocket.size * f.width;
    const flare = Math.exp(-lit * 5); // the flash lights up the sky
    if (flare > 0.02) {
      const glow = fw.createRadialGradient(cx, cy, 0, cx, cy, R * 1.7);
      glow.addColorStop(0, rocket.ink);
      glow.addColorStop(1, "transparent");
      fw.globalAlpha = 0.6 * flare;
      fw.fillStyle = glow;
      fw.fillRect(cx - R * 1.7, cy - R * 1.7, R * 3.4, R * 3.4);
    }
    for (const p of show.sparks[i]) {
      const fade = 1 - lit / p.life;
      if (fade <= 0) continue;
      const twinkle = lit > 0.9 ? 0.65 + 0.35 * Math.sin(lit * 22 + p.phase) : 1;
      for (let k = 0; k < 4; k++) { // every spark drags three fainter ones behind
        const s = lit - k * 0.055;
        if (s < 0) break;
        const out = R * (1 - Math.exp(-s * 3.2));
        put(p.letter, p.ink, cx + p.x * out, cy + p.y * out + 0.055 * f.width * s * s, unit * (k ? 0.75 : 1), fade ** 0.8 * twinkle * [1, 0.4, 0.22, 0.1][k]);
      }
    }
  });
  fw.globalAlpha = 1;
  fw.globalCompositeOperation = "source-over";
}

/* ------------------------------------------------------------ one frame of the page */
let state = "intro", openedAt = 0, last = 0;
let unlocking = false; // true while the film is only being unlocked, not shown

function draw(now) {
  requestAnimationFrame(draw);
  if (now - last < 28) return; // 30 frames a second, like the film: kinder to phones
  // on a phone the film covers the sky: leave all the power to the video
  const covered = state === "playing" && now - openedAt > 4000 && W < H;
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (covered) return;
  if (sky.clientWidth !== W || sky.clientHeight !== H) refit();
  if (state === "intro") locate();
  if (show) drawFireworks(now);
  const t = now / 1000;
  ctx.clearRect(0, 0, W, H);
  snow(t, calm.matches ? 0 : dt);
  if (state === "intro") drawGift(t, 0, Math.min(1, t / 1.2));
  if (state === "opening") {
    const age = (now - openedAt) / 1000;
    drawGift(t, calm.matches ? 0 : Math.min(1, Math.max(0, age - 0.12) / 1.1), 1);
    if (!calm.matches) drawSparks(dt, age - 0.2, box.r);
  }
}

/* ------------------------------------------------------------ intro > opening > playing > ended */
function go(next) {
  state = document.body.dataset.state = next;
  film.inert = next === "intro" || next === "opening";
  intro.inert = next !== "intro";
  card.inert = next !== "ended";
}

/** A long message on a small phone would cover the words in the snow: the film moves up a little. */
function makeRoom() {
  const h = video.offsetHeight;
  const words = (H - h) / 2 + h * 0.63; // where the greeting ends
  const over = words - (H - card.offsetHeight + 32);
  const most = (H - h) / 2 + h * 0.07; // up to the tip of the star
  film.style.setProperty("--lift", `${-Math.max(0, Math.min(over, most))}px`);
}

/** Plays from wherever the film is. If the browser says no, a play button asks for one more tap. */
async function play() {
  resume.hidden = true;
  try {
    await video.play();
  } catch (e) {
    if (e.name === "AbortError") return; // paused again before it started: nothing is wrong
    if (video.error) return failed();
    if (state === "opening") go("playing");
    resume.hidden = false;
  }
}

function failed() {
  if (state === "intro" || unlocking) return; // it gets another chance in a moment
  go("playing");
  statusText.textContent = "The video could not load. Check your connection and tap to try again.";
  resume.hidden = false;
}

ask.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!greet(who.value)) return askAgain();
  who.blur(); // closes the keyboard of the phone
  scrollTo(0, 0);
  $("intro-name").focus({ preventScroll: true }); // a screen reader reads the greeting
  measure();
});

gift.addEventListener("click", async () => {
  if (state !== "intro") return;
  if (!name) return askAgain();
  measure();
  openedAt = performance.now();
  unlockSound();
  burst();
  go("opening");
  // Phones only allow sound inside a tap, and the film starts a moment later, when the light
  // has filled the screen. Starting and stopping it here keeps that permission for later.
  unlocking = true;
  if (video.error) video.load();
  video.play().catch(() => {});
  video.pause();
  await wait(calm.matches ? 500 : 1400);
  unlocking = false;
  await play();
});

video.addEventListener("playing", () => {
  if (unlocking) return;
  statusText.textContent = "";
  resume.hidden = true;
  film.classList.remove("rewinding");
  if (state !== "playing") go("playing");
});
video.addEventListener("pause", () => {
  // a call, another tab, the lock screen: offer to continue
  if (state === "playing" && !video.ended) resume.hidden = false;
});
video.addEventListener("waiting", () => {
  if (state === "playing") statusText.textContent = "Loading…";
});
video.addEventListener("canplay", () => { statusText.textContent = ""; });
video.addEventListener("error", failed);
video.addEventListener("ended", () => {
  makeRoom();
  go("ended");
  startFireworks();
  replay.focus({ preventScroll: true });
});
video.addEventListener("click", () => {
  if (state !== "playing") return;
  if (video.paused) play();
  else video.pause();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  hush();
  if (state === "playing") video.pause();
});

resume.addEventListener("click", () => {
  unlockSound();
  if (video.error) { // start again from where it broke
    const at = video.currentTime;
    video.load();
    video.currentTime = at;
  }
  play();
});

replay.addEventListener("click", async () => {
  if (state !== "ended") return;
  stopFireworks();
  unlockSound();
  film.classList.add("rewinding");
  go("playing");
  await wait(500);
  video.currentTime = 0;
  play();
});

/** The address of the page with only the sender in it, so the next person is asked for their name.
    Chat apps cut a link at a final dot or bracket, so those signs are encoded too. */
function linkFrom(sender) {
  const safe = encodeURIComponent(sender)
    .replace(/[!'()*.~_-]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
  return `${location.origin}${location.pathname}?from=${safe}`;
}

/** The share menu of the phone, or a copied link where there is none. */
$("send").addEventListener("click", async () => {
  const link = linkFrom(name);
  if (navigator.share) {
    try {
      await navigator.share({ text: "I have a surprise for you 🎁", url: link });
      return;
    } catch (e) {
      if (e.name === "AbortError") return; // they changed their mind
    }
  }
  try {
    await navigator.clipboard.writeText(link);
    $("send-label").textContent = "Link copied";
    setTimeout(() => { $("send-label").textContent = "Send to a friend"; }, 2500);
  } catch {
    prompt("Copy this link:", link);
  }
});

function refit() {
  measure();
  makeRoom();
  if (show) sizeFireworks();
}
addEventListener("resize", refit);
document.fonts?.ready.then(measure);
measure();
requestAnimationFrame(draw););
