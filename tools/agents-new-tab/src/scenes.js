// The robots' scenes for the new tab. Each scene registers a factory with stage(id, make); app.js runs one
// at a time on the full-window canvas. Coordinates are world units with the floor at y = 0 and up negative.
// This mirrors the concept board the scenes were designed on, so the drawing code stays close to it.
/* eslint-disable */
const TAU = Math.PI * 2
const lerp = (a, b, t) => a + (b - a) * t
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
const rnd = (a, b) => a + Math.random() * (b - a)
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r) }

/* ---------- the robots ---------- */

function bot(i, x, dir = 1) {
  return { i, x, y: 0, dir, dy: 0, hl: { x: -30, y: -18 }, hr: { x: 30, y: -18 }, legs: [-13, 13], lifts: [0, 0], emo: 'idle', lx: 0, ly: 0, blink: rnd(1, 4), hop: 0, emoT: 0, base: 'idle' }
}
function rest(b, t) {
  b.dy = Math.sin(t * 1.7 + b.i * 2.1) * 0.9
  b.hl = { x: -30, y: -18 + Math.sin(t * 1.7 + b.i) * 0.6 }
  b.hr = { x: 30, y: -18 - Math.sin(t * 1.7 + b.i) * 0.6 }
  b.legs = [-13, 13]; b.lifts = [0, 0]
}
function tickBot(b, dt) {
  b.blink -= dt
  if (b.blink < -0.12) b.blink = rnd(2, 5)
  if (b.emoT > 0) { b.emoT -= dt; if (b.emoT <= 0) b.emo = b.base }
  if (b.hop > 0) { b.hop = Math.max(0, b.hop - dt * 2.2) }
  b.y = b.floor !== undefined ? b.floor : 0
  if (b.hop > 0) { b.y -= Math.sin(Math.PI * (1 - b.hop)) * 16 * (b.hopScale || 1); b.lifts = [4, 4] }
}
function feel(b, emo, secs) { b.emo = emo; b.emoT = secs }
function look(b, wx, wy) { b.lx = clamp((wx - b.x) / 60, -1, 1); b.ly = clamp((wy - (b.y - 40)) / 60, -1, 1) }

function drawShadow(ctx, b, fy) {
  const lift = Math.max(0, fy - b.y)
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.beginPath(); ctx.ellipse(b.x, fy + 1, 30 * (1 - Math.min(0.4, lift / 80)), 4.5, 0, 0, TAU); ctx.fill()
}

// Shop paint: flat enamel greys, each robot a shade apart, a recessed matte screen in a bezel, corner screws,
// a seam and a vent. The scene's light shows only as a thin coloured edge on one side.
const PAL = [
  { hi: '#aeaca8', lo: '#aeaca8', dk: '#5f5d5a', band: '#9e9c98' },
  { hi: '#a3a5a6', lo: '#a3a5a6', dk: '#575a5c', band: '#949697' },
  { hi: '#a6a9ad', lo: '#a6a9ad', dk: '#585c61', band: '#969a9e' },
]
function screw(ctx, x, y, dark) {
  ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(x, y, 1.7, 0, TAU); ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x - 1.2, y - 0.5); ctx.lineTo(x + 1.2, y + 0.5); ctx.stroke()
}
function drawBot(ctx, b, env) {
  const P = PAL[b.i], dy = b.dy, t = env.t, body = P.hi, dark = P.dk
  ctx.save()
  ctx.translate(b.x, b.y)
  // arms behind the body
  ctx.strokeStyle = dark; ctx.lineWidth = 5.5; ctx.lineCap = 'round'
  for (const [sx, h] of [[-23, b.hl], [23, b.hr]]) { ctx.beginPath(); ctx.moveTo(sx, -36 + dy); ctx.lineTo(h.x, h.y); ctx.stroke() }
  ctx.fillStyle = dark
  for (let k = 0; k < 2; k++) { rr(ctx, b.legs[k] - 6, -11 - b.lifts[k], 12, 11, 3); ctx.fill() }
  ctx.save(); if (b.tilt) { ctx.translate(0, -12); ctx.rotate(b.tilt); ctx.translate(0, 12) }
  // head detail
  ctx.fillStyle = body; ctx.strokeStyle = dark; ctx.lineWidth = 1.4
  if (b.i === 0) { for (const x of [-21, 12]) { rr(ctx, x, -66 + dy, 9, 10, 2.5); ctx.fill(); ctx.stroke() } }
  else if (b.i === 1) {
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -58 + dy); ctx.lineTo(0, -69 + dy); ctx.stroke()
    ctx.save(); const on = env.antenna || 0
    if (on > 0.05) { ctx.shadowColor = env.glow; ctx.shadowBlur = 4 + on * 14 }
    ctx.fillStyle = on > 0.05 ? `rgba(255,${220 - on * 30},${170 - on * 60},1)` : '#e2e4e4'
    ctx.beginPath(); ctx.arc(0, -71 + dy, 3.3 + on * 1.2, 0, TAU); ctx.fill(); ctx.restore()
  } else { rr(ctx, -8, -65 + dy, 16, 8, 2.5); ctx.fill(); ctx.stroke() }
  // body: flat paint, a darker lower band, outline
  rr(ctx, -28, -58 + dy, 56, 48, 12); ctx.fillStyle = body; ctx.fill()
  ctx.save(); rr(ctx, -28, -58 + dy, 56, 48, 12); ctx.clip()
  ctx.fillStyle = P.band; ctx.fillRect(-28, -19 + dy, 56, 10)
  // the scene's light as a thin edge on one side
  if (env.rim) { const side = env.rimSide || 1; ctx.fillStyle = env.rim; ctx.fillRect(side > 0 ? 25.5 : -28, -58 + dy, 2.5, 48) }
  ctx.restore()
  rr(ctx, -28, -58 + dy, 56, 48, 12); ctx.strokeStyle = dark; ctx.lineWidth = 1.4; ctx.stroke()
  for (const [x, y] of [[-23.5, -53.5], [23.5, -53.5], [-23.5, -14.5], [23.5, -14.5]]) screw(ctx, x, y + dy, dark)
  ctx.strokeStyle = dark; ctx.lineWidth = 1.2
  for (const y of [-15.5, -12.8]) { ctx.beginPath(); ctx.moveTo(-7, y + dy); ctx.lineTo(7, y + dy); ctx.stroke() }
  // recessed matte screen
  rr(ctx, -21.5, -53 + dy, 43, 31, 7); ctx.fillStyle = '#15181a'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.6; ctx.stroke()
  face(ctx, b, dy, env.glow, t)
  ctx.restore()
  if (b.book) drawBook(ctx, b, dy, t)
  // flat mitts
  for (const h of [b.hl, b.hr]) { ctx.fillStyle = body; ctx.beginPath(); ctx.arc(h.x, h.y, 6, 0, TAU); ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.4; ctx.stroke() }
  if (b.zzz) zzz(ctx, dy, t)
  ctx.restore()
}
// Faces. Eyes glow on the matte screen; lids are made by clipping an eye from the top (optionally slanted),
// brows are short glowing dashes above the eyes, and a blush is two soft pink marks.
const EMOTIONS = {
  // shared
  idle: { l: { lid: 0 }, r: { lid: 0 } },
  focus: { l: { lid: 0.45 }, r: { lid: 0.45 } },
  wow: { l: { rx: 4.2, ry: 5.8 }, r: { rx: 4.2, ry: 5.8 }, mouth: 'o' },
  sad: { l: { lid: 0.2, tilt: -0.35 }, r: { lid: 0.2, tilt: -0.35 }, brows: [-0.35, 7], mouth: 'frown' },
  happy: { eyes: 'arc', mouth: 'smile' },
  sleep: { eyes: 'sleep' },
  laugh: { eyes: 'arc', mouth: 'open' },
  wink: { l: { lid: 0 }, r: { closed: true }, mouth: 'grin' },
  // the reserved, dry one
  deadpan: { l: { lid: 0.42 }, r: { lid: 0.42 }, mouth: 'line' },
  skeptic: { l: { lid: 0.5, tilt: 0.12 }, r: { lid: 0.08 }, browL: [-0.12, 5.6], browR: [0.22, 10.5], mouth: 'slant' },
  unimpressed: { l: { lid: 0.58 }, r: { lid: 0.58 }, mouth: 'flat' },
  annoyed: { l: { lid: 0.36, tilt: 0.38 }, r: { lid: 0.36, tilt: 0.38 }, brows: [0.45, 7], mouth: 'frown' },
  amused: { l: { lid: 0.4, tilt: -0.08 }, r: { lid: 0.34, tilt: -0.08 }, mouth: 'half' },
  fond: { eyes: 'soft', mouth: 'small' },
  flustered: { l: { rx: 2.9, ry: 3.6 }, r: { rx: 2.9, ry: 3.6 }, blush: true, mouth: 'wave' },
  proud: { eyes: 'shut', mouth: 'half' },
  // the cheerful prankster
  gleeful: { eyes: 'arc', mouth: 'open-small' },
  mischief: { l: { lid: 0.48, tilt: 0.3 }, r: { lid: 0.48, tilt: 0.3 }, mouth: 'grin' },
  sheepish: { l: { rx: 3, ry: 3.8 }, r: { rx: 3, ry: 3.8 }, brows: [-0.4, 7.5], blush: true, mouth: 'wave' },
  bored: { l: { lid: 0.62, tilt: -0.2 }, r: { lid: 0.62, tilt: -0.2 }, mouth: 'yawn' },
  excited: { l: { rx: 4.4, ry: 5.6 }, r: { rx: 4.4, ry: 5.6 }, mouth: 'open-small' },
  // the thinker
  pensive: { l: { lid: 0.3, tilt: -0.22 }, r: { lid: 0.3, tilt: -0.22 }, brows: [-0.25, 7.5], mouth: 'side' },
  puzzled: { l: { lid: 0 }, r: { lid: 0.42 }, browL: [-0.2, 10.5], browR: [0.3, 5.8], mouth: 'squiggle' },
  fascinated: { l: { rx: 4.1, ry: 5.3 }, r: { rx: 4.1, ry: 5.3 }, browL: [0, 10], browR: [0, 10], mouth: 'o-small' },
  eureka: { eyes: 'spark', mouth: 'open-small' },
  dreamy: { l: { lid: 0.5, tilt: -0.2 }, r: { lid: 0.5, tilt: -0.2 }, mouth: 'small' },
  absorbed: { l: { lid: 0.3 }, r: { lid: 0.3 }, mouth: 'dot' },
  content: { eyes: 'soft', mouth: 'smile' },
}
function face(ctx, b, dy, glow, t) {
  const E = -39 + dy, lx = b.lx * 2.4, ly = b.ly * 1.9
  const f = EMOTIONS[b.face || b.emo] || EMOTIONS.idle
  ctx.save()
  ctx.shadowColor = glow; ctx.shadowBlur = 5
  ctx.fillStyle = ctx.strokeStyle = '#eef2ef'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  const shut = b.blink < 0
  const eye = (x, o = {}) => {
    const side = x < 0 ? -1 : 1, ex = x + lx, ey = E + ly, rx = o.rx || 3.4, ry = (o.ry || 4.6) * (shut ? 0.12 : 1)
    if (o.closed) { ctx.beginPath(); ctx.arc(ex, ey + 1, 3.8, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); return }
    ctx.save()
    if (o.lid && !shut) {
      // the lid line through the eye; tilt > 0 drops the inner corner (cross), < 0 drops the outer (soft)
      const y0 = ey - ry + 2 * ry * o.lid, k = Math.tan(o.tilt || 0) * -side, w = rx + 3
      ctx.beginPath(); ctx.moveTo(ex - w, y0 - k * w); ctx.lineTo(ex + w, y0 + k * w); ctx.lineTo(ex + w, ey + ry + 3); ctx.lineTo(ex - w, ey + ry + 3); ctx.closePath(); ctx.clip()
    }
    ctx.beginPath(); ctx.ellipse(ex, ey, rx, Math.max(0.7, ry), 0, 0, TAU); ctx.fill()
    ctx.restore()
  }
  const brow = (x, ang, h) => {
    const side = x < 0 ? -1 : 1, cx = x + lx * 0.6, cy = E - h + ly * 0.5, a = ang * -side
    ctx.save(); ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(cx - Math.cos(a) * 3.6, cy - Math.sin(a) * 3.6); ctx.lineTo(cx + Math.cos(a) * 3.6, cy + Math.sin(a) * 3.6); ctx.stroke(); ctx.restore()
  }
  if (f.eyes === 'arc') { for (const x of [-9.5, 9.5]) { ctx.beginPath(); ctx.arc(x + lx * 0.5, E + 3 + ly * 0.5, 4.4, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke() } }
  else if (f.eyes === 'soft') { for (const x of [-9.5, 9.5]) { ctx.beginPath(); ctx.arc(x + lx * 0.5, E + 1 + ly * 0.5, 3.6, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke() } }
  else if (f.eyes === 'shut') { for (const x of [-9.5, 9.5]) { ctx.beginPath(); ctx.moveTo(x - 3.8, E + 0.5); ctx.quadraticCurveTo(x, E + 2.2, x + 3.8, E + 0.5); ctx.stroke() } }
  else if (f.eyes === 'sleep') { for (const x of [-9.5, 9.5]) { ctx.beginPath(); ctx.arc(x, E + 1, 3.8, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke() } }
  else if (f.eyes === 'spark') {
    for (const x of [-9.5, 9.5]) {
      const ex = x + lx, ey = E + ly, r = 4.8 + Math.sin(t * 9) * 0.4
      ctx.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr2 = k % 2 ? r * 0.32 : r; ctx.lineTo(ex + Math.cos(a) * rr2, ey + Math.sin(a) * rr2) } ctx.closePath(); ctx.fill()
    }
  } else { eye(-9.5, f.l); eye(9.5, f.r) }
  if (f.brows) { brow(-9.5, f.brows[0], f.brows[1]); brow(9.5, f.brows[0], f.brows[1]) }
  if (f.browL) brow(-9.5, f.browL[0], f.browL[1])
  if (f.browR) brow(9.5, f.browR[0], f.browR[1])
  if (f.blush) { ctx.save(); ctx.shadowColor = 'rgba(255,120,150,0.9)'; ctx.fillStyle = 'rgba(255,150,170,0.75)'; for (const x of [-14, 14]) { ctx.beginPath(); ctx.ellipse(x, E + 8, 3.2, 1.3, 0, 0, TAU); ctx.fill() } ctx.restore() }
  const mx = lx * 0.5, M = E + 10
  ctx.beginPath()
  switch (f.mouth) {
    case 'smile': ctx.arc(mx, E + 7, 5, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke(); break
    case 'small': ctx.arc(mx, E + 8, 3.2, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke(); break
    case 'open': ctx.arc(mx, E + 7, 5.6, 0, Math.PI); ctx.closePath(); ctx.fill(); break
    case 'open-small': ctx.ellipse(mx, M - 1, 4, 3, 0, 0, Math.PI); ctx.closePath(); ctx.fill(); break
    case 'grin': ctx.arc(mx + 1, E + 5, 6.5, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); break
    case 'o': ctx.ellipse(mx, E + 13, 2.6, 3.4, 0, 0, TAU); ctx.stroke(); break
    case 'o-small': ctx.ellipse(mx + 0.5, M + 1, 1.7, 2, 0, 0, TAU); ctx.stroke(); break
    case 'dot': ctx.arc(mx, M + 1, 1, 0, TAU); ctx.fill(); break
    case 'yawn': { const q = (Math.sin(t * 0.9) + 1) / 2; ctx.ellipse(mx, M + 1, 2 + q * 1.4, 1.2 + q * 2.6, 0, 0, TAU); ctx.stroke(); break }
    case 'line': ctx.moveTo(mx - 1, M + 1); ctx.lineTo(mx + 4, M + 1); ctx.stroke(); break
    case 'flat': ctx.moveTo(mx - 4, M + 1.5); ctx.lineTo(mx + 4, M + 1.5); ctx.stroke(); break
    case 'slant': ctx.moveTo(mx - 3.5, M + 2); ctx.lineTo(mx + 4, M + 0.5); ctx.stroke(); break
    case 'half': ctx.moveTo(mx - 4, M + 1.5); ctx.lineTo(mx + 1, M + 1.5); ctx.quadraticCurveTo(mx + 4, M + 1.5, mx + 5.5, M - 1.5); ctx.stroke(); break
    case 'side': ctx.moveTo(mx + 1, M + 1.5); ctx.lineTo(mx + 5, M + 0.8); ctx.stroke(); break
    case 'frown': ctx.arc(mx, E + 16, 4.2, Math.PI * 1.25, Math.PI * 1.75); ctx.stroke(); break
    case 'wave': ctx.moveTo(mx - 4, M + 1.5); for (let k = 1; k <= 4; k++) ctx.lineTo(mx - 4 + k * 2, M + 1.5 + (k % 2 ? -1.2 : 0.4)); ctx.stroke(); break
    case 'squiggle': ctx.moveTo(mx - 3.5, M + 1); ctx.bezierCurveTo(mx - 1, M - 1.5, mx + 1, M + 3, mx + 4, M); ctx.stroke(); break
  }
  ctx.restore()
}
// an open book held between the robot's hands
function drawBook(ctx, b, dy, t) {
  const x = (b.hl.x + b.hr.x) / 2, y = (b.hl.y + b.hr.y) / 2 - 1
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 0.7) * 0.03)
  ctx.fillStyle = '#7a3f30'; rr(ctx, -15, -9, 30, 17, 2); ctx.fill()
  ctx.fillStyle = '#efe8d8'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(-7, -9, -13.5, -7); ctx.lineTo(-13.5, 6); ctx.quadraticCurveTo(-7, 4, 0, 7); ctx.quadraticCurveTo(7, 4, 13.5, 6); ctx.lineTo(13.5, -7); ctx.quadraticCurveTo(7, -9, 0, -6); ctx.fill()
  ctx.fillStyle = 'rgba(40,40,40,0.35)'
  for (let k = 0; k < 4; k++) { ctx.fillRect(-11.5, -4 + k * 2.6, 9, 0.7); ctx.fillRect(2.5, -4 + k * 2.6, 9, 0.7) }
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(-0.4, -6, 0.8, 13)
  ctx.restore()
}
function zzz(ctx, dy, t) {
  ctx.strokeStyle = 'rgba(243,247,247,0.8)'; ctx.lineWidth = 1.4; ctx.lineJoin = 'round'
  for (let k = 0; k < 3; k++) {
    const q = (t * 0.4 + k / 3) % 1, s = 2.2 + q * 3, x = 20 + q * 14, y = -64 + dy - q * 30
    ctx.save(); ctx.globalAlpha = Math.min(1, (1 - q) * 1.6, q * 6)
    ctx.beginPath(); ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y - s); ctx.lineTo(x - s, y + s); ctx.lineTo(x + s, y + s); ctx.stroke(); ctx.restore()
  }
}
// moves a hand toward a target, at most `reach` from the shoulder
function reachTo(b, side, wx, wy, reach = 52) {
  const sx = side * 23, sy = -36 + b.dy
  let x = wx - b.x - sx, y = wy - b.y - sy
  const d = Math.hypot(x, y), k = d > reach ? reach / d : 1
  const h = { x: sx + x * k, y: sy + y * k }
  if (side < 0) b.hl = h; else b.hr = h
}

/* ---------- scene registry ---------- */
export const FACTORIES = {}
function stage(id, make) { FACTORIES[id] = make }

/* ---------- 01 stargazers ---------- */
// A campsite on a hilltop: the Milky Way wheeling slowly overhead, mountains and pines below, a tent, and a
// campfire that lights the robots warm on one side while the moon lights them cool on the other. Ears minds
// the telescope, Antenna traces constellations (and roasts marshmallows between them), Crest sits on a log.
stage('cv-stars', () => {
  const hill = (x) => 0.00032 * x * x
  const FIRE = 26, TEL = -118, TENT = 205, LOG = 95
  const bots = [bot(0, -170), bot(1, -42), bot(2, LOG)]
  bots.forEach((b) => (b.floor = hill(b.x)))
  const NAMES = ['the kettle', 'the big spoon', 'the croissant', 'the espresso cup', 'grumpy ears', 'the lost sock', 'the bao', 'the paper plane', 'the ladle', 'the sleepy cat', 'the antenna', 'the teapot']
  // star field in sky units (u across, v down); tint: 0 cool white, 1 blue, 2 warm
  const stars = Array.from({ length: 260 }, () => ({ u: Math.random() * 1.3 - 0.15, v: Math.pow(Math.random(), 1.25) * 0.85 - 0.1, m: Math.pow(Math.random(), 3.2), ph: rnd(0, TAU), tint: Math.random() < 0.15 ? 2 : Math.random() < 0.3 ? 1 : 0 }))
  const S = { ww: 640, hh: 300, floor: 0.8, t: 0, con: null, wait: 1.5, shoot: null, nextShoot: 6, fresh: [], peek: 0, later: [],
    sparks: [], roast: null, roastNext: true, mw: null, mwKey: '' }
  const POLE = { u: 0.12, v: 0.06 }, SPIN = 0.0035 // the sky turns about a pole star, very slowly
  const rot = () => S.t * SPIN
  function scr(s) {
    const a = rot(), asp = S.W / S.H, du = (s.u - POLE.u) * asp, dv = s.v - POLE.v
    const u = POLE.u + (du * Math.cos(a) - dv * Math.sin(a)) / asp, v = POLE.v + du * Math.sin(a) + dv * Math.cos(a)
    return { x: u * S.W, y: v * S.H }
  }
  const world = (s) => { const p = scr(s); return { x: (p.x - S.v.cx) / S.v.s, y: (p.y - S.v.gy) / S.v.s } }
  const visible = (s) => { const p = scr(s); return p.x > S.W * 0.08 && p.x < S.W * 0.92 && p.y > S.H * 0.06 && p.y < S.H * 0.55 }
  function newCon() {
    const pool = stars.filter((s) => (s.m > 0.3 || s.fresh) && visible(s))
    const fresh = S.fresh.shift()
    let cur = fresh || pool[Math.floor(Math.random() * pool.length)]
    if (!cur) return
    const chain = [cur], asp = S.W / S.H
    for (let k = 0; k < 5; k++) {
      let best = null, bd = 1e9
      for (const s of pool) {
        if (chain.includes(s)) continue
        const d = Math.hypot((s.u - cur.u) * asp, s.v - cur.v)
        if (d > 0.05 && d < 0.3 && d < bd) { bd = d; best = s }
      }
      if (!best) break
      chain.push(best); cur = best
    }
    S.con = { chain, p: 0, hold: 0, fade: 1, name: NAMES[Math.floor(Math.random() * NAMES.length)] }
  }
  const later = (d, fn) => S.later.push({ at: S.t + d, fn })

  S.update = (dt) => {
    S.t += dt
    const due = S.later.filter((l) => l.at <= S.t); S.later = S.later.filter((l) => l.at > S.t); due.forEach((l) => l.fn())
    bots.forEach((b) => { rest(b, S.t); tickBot(b, dt) })
    const [tel, point, sit] = bots
    // Ears and the telescope
    S.peek -= dt
    if (S.peek < -9) S.peek = 2.4
    if (S.peek > 0) { tel.base = 'happy'; tel.lx = 0.4; tel.ly = -1; reachTo(tel, 1, TEL, -40 + hill(TEL)) }
    else { tel.base = 'focus'; tel.lx = 1; tel.ly = -0.2; reachTo(tel, 1, TEL - 15, -46 + hill(TEL - 15)); reachTo(tel, -1, TEL - 32, -52 + hill(TEL - 32)) }
    if (tel.emoT <= 0) tel.emo = tel.base
    // Crest on the log, looking up
    sit.dy += 9; sit.legs = [-18, 18]; sit.lifts = [0, 0]
    sit.hl = { x: -20, y: -12 }; sit.hr = { x: 20, y: -12 }
    sit.ly = -1; sit.lx = Math.sin(S.t * 0.2) * 0.5
    sit.base = S.con && S.con.hold > 0 ? 'happy' : 'idle'; if (sit.emoT <= 0) sit.emo = sit.base
    // constellations, with marshmallows in between
    if (!S.con && !S.roast) {
      S.wait -= dt
      if (S.wait <= 0) {
        if (S.roastNext && Math.random() < 0.55) S.roast = { t: 0, burn: Math.random() < 0.35, done: false }
        else newCon()
        S.roastNext = !S.roast
      }
    } else if (S.con) {
      const c = S.con
      if (c.p < c.chain.length - 1) c.p = Math.min(c.chain.length - 1, c.p + dt * 0.75)
      else if (c.hold < 3.6) { if (c.hold === 0) feel(point, 'happy', 1.6); c.hold += dt }
      else { c.fade -= dt * 0.7; if (c.fade <= 0) { S.con = null; S.wait = rnd(1.5, 3); S.roastNext = true } }
    }
    point.stick = null
    if (S.con && S.con.hold <= 0) {
      const c = S.con, k = Math.floor(c.p), f = c.p - k
      const a = world(c.chain[k]), b2 = world(c.chain[Math.min(c.chain.length - 1, k + 1)])
      const tip = { x: lerp(a.x, b2.x, f), y: lerp(a.y, b2.y, f) }
      reachTo(point, 1, tip.x, tip.y, 56); look(point, tip.x, tip.y); point.base = 'focus'
    } else if (S.roast) {
      // hold a marshmallow over the fire; sometimes it catches
      const r = S.roast; r.t += dt
      const out = ease(Math.min(1, r.t / 0.6)) * (r.t > 5.4 ? Math.max(0, 1 - (r.t - 5.4) / 0.6) : 1)
      const hx = lerp(point.x + 28, point.x + 34, out), hy = -26 + hill(point.x)
      point.hr = { x: hx - point.x, y: hy - point.y }
      point.stick = { x0: hx, y0: hy, x1: lerp(hx + 20, FIRE - 2, out), y1: lerp(hy - 18, -34 + Math.sin(S.t * 2) * 1.5, out), toast: Math.min(1, r.t / 4), fire: r.burn && r.t > 3.2 && r.t < 4.4 }
      look(point, FIRE, -30); point.base = 'focus'
      if (r.burn && r.t > 3.2 && !r.gasp) { r.gasp = true; feel(point, 'wow', 1.1); feel(tel, 'wow', 0.5) }
      if (r.burn && r.t > 4.4 && !r.laughed) { r.laughed = true; feel(point, 'laugh', 1.6) }
      if (!r.burn && r.t > 4.4 && !r.yum) { r.yum = true; feel(point, 'happy', 1.4) }
      if (r.t > 6) { S.roast = null; S.wait = rnd(1, 2) }
    } else { point.base = 'idle'; point.ly = -0.7 }
    if (point.emoT <= 0) point.emo = point.base
    // shooting stars
    S.nextShoot -= dt
    if (S.nextShoot <= 0) {
      S.nextShoot = rnd(8, 14); S.shoot = { u: rnd(0.35, 0.95), v: rnd(0.04, 0.25), life: 0 }
      bots.forEach((b, i) => { feel(b, 'wow', 1.1 + i * 0.1); later(1.1 + i * 0.12, () => { feel(b, 'happy', 1.4); if (b !== sit) b.hop = 1 }) })
    }
    if (S.shoot) { S.shoot.life += dt; if (S.shoot.life > 1.2) S.shoot = null }
    for (const s of stars) if (s.fresh) s.fresh = Math.max(0, s.fresh - dt * 0.15)
    // sparks off the fire
    S.flare = Math.max(0, (S.flare || 0) - dt * 0.7)
    if (Math.random() < dt * (7 + S.flare * 50)) S.sparks.push({ x: FIRE + rnd(-5, 5), y: -14, vx: rnd(-8, 8), vy: rnd(-34, -22) * (1 + S.flare), life: 0, max: rnd(1, 2.2) })
    for (const p of S.sparks) { p.life += dt; p.x += (p.vx + Math.sin(S.t * 3 + p.max * 9) * 6) * dt; p.y += p.vy * dt }
    S.sparks = S.sparks.filter((p) => p.life < p.max)
  }
  const nearFire = (p) => Math.abs(p.x - FIRE) < 32 && p.y > -64 && p.y < 12
  S.hot = (p) => nearFire(p)
  S.click = (p) => {
    // poke the campfire: it flares up and showers sparks, and everyone warms to it
    if (nearFire(p)) { S.flare = 1.4; bots.forEach((b, i) => later(i * 0.1, () => feel(b, 'happy', 1.4))); return }
    const a = -rot(), asp = S.W / S.H, du = (p.sx - POLE.u) * asp, dv = Math.min(p.sy, 0.55) - POLE.v
    const s = { u: POLE.u + (du * Math.cos(a) - dv * Math.sin(a)) / asp, v: POLE.v + du * Math.sin(a) + dv * Math.cos(a), m: 1, ph: 0, fresh: 1, tint: 0 }
    stars.push(s); S.fresh.push(s)
    bots.forEach((b) => feel(b, 'wow', 0.8))
  }

  // the Milky Way: a soft diagonal band of dust and tiny stars, drawn once per window size
  function milkyWay(W, H) {
    const key = W + 'x' + H
    if (S.mwKey === key) return S.mw
    const c = document.createElement('canvas'), d = Math.ceil(Math.hypot(W, H))
    c.width = c.height = d
    const g = c.getContext('2d')
    g.translate(d / 2, d / 2); g.rotate(-0.55)
    for (let k = 0; k < 90; k++) {
      const x = rnd(-d / 2, d / 2), y = rnd(-1, 1) * d * 0.05 * (1 + Math.sin(x / d * 7)), r = rnd(d * 0.03, d * 0.09)
      const gr = g.createRadialGradient(x, y, 0, x, y, r)
      const hue = Math.random() < 0.3 ? '190,170,235' : '150,175,235'
      gr.addColorStop(0, `rgba(${hue},${rnd(0.025, 0.05)})`); gr.addColorStop(1, `rgba(${hue},0)`)
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill()
    }
    // dark dust lanes
    for (let k = 0; k < 26; k++) {
      const x = rnd(-d / 2, d / 2), y = rnd(-0.4, 0.4) * d * 0.05, r = rnd(d * 0.01, d * 0.035)
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(3,5,10,0.35)'); gr.addColorStop(1, 'rgba(3,5,10,0)')
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill()
    }
    for (let k = 0; k < 1400; k++) {
      const x = rnd(-d / 2, d / 2), y = (Math.random() + Math.random() + Math.random() - 1.5) * d * 0.06
      g.fillStyle = `rgba(230,236,255,${rnd(0.15, 0.55)})`; g.fillRect(x, y, rnd(0.5, 1.2), rnd(0.5, 1.2))
    }
    S.mw = c; S.mwKey = key
    return c
  }
  function ridge(ctx, X, base, amp, seed, color) {
    ctx.beginPath(); ctx.moveTo(-X, 400)
    for (let x = -X; x <= X; x += 8) ctx.lineTo(x, base - amp * (0.55 + 0.25 * Math.sin(x * 0.006 + seed) + 0.15 * Math.sin(x * 0.017 + seed * 2) + 0.05 * Math.sin(x * 0.05 + seed * 3)))
    ctx.lineTo(X, 400); ctx.closePath(); ctx.fillStyle = color; ctx.fill()
  }
  function pines(ctx, X, base, amp, seed, color) {
    ctx.fillStyle = color
    for (let x = -X; x <= X; x += 11) {
      const h = 10 + 9 * (0.5 + 0.5 * Math.sin(x * 0.37 + seed)), y = base - amp * (0.55 + 0.25 * Math.sin(x * 0.006 + seed) + 0.15 * Math.sin(x * 0.017 + seed * 2) + 0.05 * Math.sin(x * 0.05 + seed * 3)) + 2
      if (Math.sin(x * 0.11 + seed) < -0.3) continue
      ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x - h * 0.32, y); ctx.lineTo(x + h * 0.32, y); ctx.closePath(); ctx.fill()
    }
  }
  function flame(ctx, x, y, w, h, color, ph) {
    const sway = Math.sin(S.t * 9 + ph) * w * 0.25, hh = h * (0.85 + 0.15 * Math.sin(S.t * 13 + ph * 2))
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x - w, y)
    ctx.bezierCurveTo(x - w, y - hh * 0.5, x + sway - w * 0.2, y - hh * 0.7, x + sway, y - hh)
    ctx.bezierCurveTo(x + sway + w * 0.2, y - hh * 0.7, x + w, y - hh * 0.5, x + w, y); ctx.closePath(); ctx.fill()
  }

  S.draw = (ctx, W, H, v) => {
    const sky = ctx.createLinearGradient(0, 0, 0, H)
    sky.addColorStop(0, '#02030a'); sky.addColorStop(0.55, '#08102a'); sky.addColorStop(0.85, '#131a38'); sky.addColorStop(1, '#1d1d36')
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H)
    // the Milky Way and stars turn together about the pole
    const mw = milkyWay(W, H), d = mw.width, pole = { x: POLE.u * W, y: POLE.v * H }
    ctx.save(); ctx.translate(pole.x, pole.y); ctx.rotate(rot()); ctx.translate(W * 0.55 - pole.x, H * 0.3 - pole.y); ctx.drawImage(mw, -d / 2, -d / 2); ctx.restore()
    // moon
    const mx = W * 0.82, my = H * 0.16, mr = Math.max(10, H * 0.04)
    const mg = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 7); mg.addColorStop(0, 'rgba(200,215,255,0.18)'); mg.addColorStop(1, 'rgba(200,215,255,0)')
    ctx.fillStyle = mg; ctx.fillRect(0, 0, W, H)
    const mf = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, 1, mx, my, mr); mf.addColorStop(0, '#f4f6fb'); mf.addColorStop(1, '#c9d0de')
    // a true crescent: the lit disc minus the shadow, so the sky shows through
    ctx.save(); ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.clip()
    ctx.beginPath(); ctx.rect(mx - mr * 2, my - mr * 2, mr * 4, mr * 4); ctx.arc(mx - mr * 0.42, my - mr * 0.18, mr * 0.9, 0, TAU)
    ctx.fillStyle = mf; ctx.fill('evenodd'); ctx.restore()
    const TINT = ['235,240,255', '190,210,255', '255,226,190']
    for (const s of stars) {
      const p = scr(s)
      if (p.y > H * 0.8 || p.x < -4 || p.x > W + 4 || p.y < -4) continue
      const tw = 0.55 + 0.45 * Math.sin(S.t * (1 + s.m * 2) + s.ph), r = 0.45 + s.m * 1.5 + (s.fresh || 0) * 2.5
      ctx.fillStyle = `rgba(${TINT[s.tint]},${(0.22 + s.m * 0.78) * tw})`
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill()
      if (s.m > 0.75) { ctx.strokeStyle = `rgba(${TINT[s.tint]},${0.18 * tw})`; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(p.x - r * 4, p.y); ctx.lineTo(p.x + r * 4, p.y); ctx.moveTo(p.x, p.y - r * 4); ctx.lineTo(p.x, p.y + r * 4); ctx.stroke() }
    }
    if (S.con) {
      const c = S.con
      ctx.save(); ctx.globalAlpha = c.fade; ctx.strokeStyle = 'rgba(190,210,255,0.55)'; ctx.lineWidth = 1; ctx.shadowColor = 'rgba(190,210,255,0.9)'; ctx.shadowBlur = 6
      ctx.beginPath(); const p0 = scr(c.chain[0]); ctx.moveTo(p0.x, p0.y)
      for (let k = 1; k <= Math.ceil(c.p); k++) {
        const a = scr(c.chain[k - 1]), b = scr(c.chain[k]), f = Math.min(1, c.p - (k - 1))
        ctx.lineTo(lerp(a.x, b.x, f), lerp(a.y, b.y, f))
      }
      ctx.stroke()
      for (let k = 0; k <= Math.floor(c.p); k++) { const p = scr(c.chain[k]); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, TAU); ctx.fill() }
      if (c.hold > 0) {
        // the robots' name for it
        const pts = c.chain.map(scr), cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cy = Math.max(...pts.map((p) => p.y)) + 18
        ctx.shadowBlur = 0; ctx.globalAlpha = c.fade * Math.min(1, c.hold * 2)
        ctx.fillStyle = 'rgba(205,220,255,0.85)'; ctx.font = 'italic 500 15px "Cormorant Garamond", Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
        ctx.fillText(c.name, cx, cy)
      }
      ctx.restore()
    }
    if (S.shoot) {
      const s = S.shoot, q = s.life / 1.2, x = (s.u - q * 0.35) * W, y = (s.v + q * 0.2) * H
      ctx.save(); ctx.globalAlpha = Math.sin(Math.PI * q)
      const tg = ctx.createLinearGradient(x, y, x + 0.12 * W, y - 0.07 * H); tg.addColorStop(0, '#fff'); tg.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.strokeStyle = tg; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.12 * W, y - 0.07 * H); ctx.stroke(); ctx.restore()
    }

    ctx.save(); ctx.translate(v.cx, v.gy); ctx.scale(v.s, v.s)
    const X = W / v.s / 2 + 20
    // horizon haze, then two mountain ridges with pines on the nearer one
    const hz = ctx.createLinearGradient(0, -150, 0, 0); hz.addColorStop(0, 'rgba(60,70,120,0)'); hz.addColorStop(1, 'rgba(60,70,120,0.18)')
    ctx.fillStyle = hz; ctx.fillRect(-X, -150, 2 * X, 150)
    ridge(ctx, X, -40, 90, 1.3, '#0d1328')
    ridge(ctx, X, -18, 52, 4.1, '#090e1d'); pines(ctx, X, -18, 52, 4.1, '#070b17')
    // the hilltop
    ctx.beginPath(); ctx.moveTo(-X, hill(-X))
    for (let x = -X; x <= X; x += 10) ctx.lineTo(x, hill(x))
    ctx.lineTo(X, 600); ctx.lineTo(-X, 600); ctx.closePath()
    const hg = ctx.createLinearGradient(0, 0, 0, 140); hg.addColorStop(0, '#0e1524'); hg.addColorStop(1, '#04060b')
    ctx.fillStyle = hg; ctx.fill()
    ctx.strokeStyle = 'rgba(170,190,235,0.2)'; ctx.lineWidth = 1; ctx.beginPath()
    for (let x = -X; x <= X; x += 10) x === -X ? ctx.moveTo(x, hill(x)) : ctx.lineTo(x, hill(x)); ctx.stroke()
    // the fire's warm pool on the ground
    const flick = (0.85 + 0.15 * Math.sin(S.t * 11) * Math.sin(S.t * 4.3)) * (1 + (S.flare || 0) * 0.45)
    const pool = ctx.createRadialGradient(FIRE, 0, 4, FIRE, 0, 210); pool.addColorStop(0, `rgba(255,150,70,${0.34 * flick})`); pool.addColorStop(1, 'rgba(255,150,70,0)')
    ctx.save(); ctx.scale(1, 0.32); ctx.fillStyle = pool; ctx.beginPath(); ctx.arc(FIRE, 0, 210, 0, TAU); ctx.fill(); ctx.restore()
    // grass tufts
    ctx.strokeStyle = 'rgba(120,140,170,0.28)'; ctx.lineWidth = 1
    for (let x = -X; x <= X; x += 17) {
      if (Math.abs(x - FIRE) < 30) continue
      const y = hill(x) + 2, s = Math.sin(S.t * 1.2 + x * 0.05) * 1.5
      for (const dx of [-2, 0, 2]) { ctx.beginPath(); ctx.moveTo(x + dx, y); ctx.quadraticCurveTo(x + dx + s * 0.5, y - 4, x + dx * 1.6 + s, y - 7 - Math.abs(dx)); ctx.stroke() }
    }
    // the tent, glowing from inside
    const ty0 = hill(TENT)
    ctx.fillStyle = '#2a2f45'; ctx.beginPath(); ctx.moveTo(TENT - 42, ty0); ctx.lineTo(TENT, ty0 - 52); ctx.lineTo(TENT + 42, ty0); ctx.closePath(); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.moveTo(TENT, ty0 - 52); ctx.lineTo(TENT - 42, ty0); ctx.lineTo(TENT - 30, ty0); ctx.closePath(); ctx.fill()
    const door = ctx.createLinearGradient(0, ty0 - 34, 0, ty0); door.addColorStop(0, 'rgba(255,190,110,0.55)'); door.addColorStop(1, 'rgba(255,150,80,0.85)')
    ctx.fillStyle = door; ctx.beginPath(); ctx.moveTo(TENT - 13, ty0); ctx.lineTo(TENT, ty0 - 34); ctx.lineTo(TENT + 13, ty0); ctx.closePath(); ctx.fill()
    ctx.strokeStyle = 'rgba(180,190,220,0.35)'; ctx.lineWidth = 0.7
    ctx.beginPath(); ctx.moveTo(TENT, ty0 - 52); ctx.lineTo(TENT + 66, hill(TENT + 66)); ctx.moveTo(TENT, ty0 - 52); ctx.lineTo(TENT - 66, hill(TENT - 66)); ctx.stroke()
    // telescope
    const ty = hill(TEL)
    ctx.strokeStyle = '#3f4a52'; ctx.lineWidth = 2.4
    for (const lx of [-14, 0, 14]) { ctx.beginPath(); ctx.moveTo(TEL, ty - 44); ctx.lineTo(TEL + lx, ty); ctx.stroke() }
    ctx.save(); ctx.translate(TEL, ty - 46); ctx.rotate(-0.62)
    const tg = ctx.createLinearGradient(0, -6, 0, 6); tg.addColorStop(0, '#b9c3ca'); tg.addColorStop(1, '#56616a')
    ctx.fillStyle = tg; rr(ctx, -16, -5, 58, 10, 3); ctx.fill(); rr(ctx, 40, -7, 10, 14, 2); ctx.fill()
    ctx.fillStyle = 'rgba(255,170,100,0.35)'; ctx.fillRect(-14, 3, 54, 1.5)
    ctx.fillStyle = '#2b333a'; rr(ctx, -24, -3, 9, 6, 2); ctx.fill(); ctx.restore()
    // Crest's log
    const ly = hill(LOG)
    ctx.fillStyle = '#3a2a22'; rr(ctx, LOG - 30, ly - 9, 60, 11, 5); ctx.fill()
    ctx.fillStyle = '#5a4033'; ctx.beginPath(); ctx.ellipse(LOG + 30, ly - 3.5, 3, 5.5, 0, 0, TAU); ctx.fill()
    ctx.fillStyle = 'rgba(255,170,100,0.25)'; ctx.fillRect(LOG - 28, ly - 9, 56, 1.5)
    // the campfire: stones, logs, flames, sparks
    for (let k = 0; k < 7; k++) { const a = Math.PI + (k / 6) * Math.PI; ctx.fillStyle = k % 2 ? '#3b3f4a' : '#2e323c'; ctx.beginPath(); ctx.ellipse(FIRE + Math.cos(a) * 17, 1 + Math.sin(a) * -3 + 2, 5.5, 3.6, 0, 0, TAU); ctx.fill() }
    ctx.strokeStyle = '#4a3226'; ctx.lineWidth = 4; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(FIRE - 12, 0); ctx.lineTo(FIRE + 10, -7); ctx.moveTo(FIRE + 12, 0); ctx.lineTo(FIRE - 9, -7); ctx.stroke()
    const glow = ctx.createRadialGradient(FIRE, -14, 2, FIRE, -14, 60); glow.addColorStop(0, `rgba(255,170,80,${0.5 * flick})`); glow.addColorStop(1, 'rgba(255,140,60,0)')
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(FIRE, -14, 60, 0, TAU); ctx.fill()
    ctx.save(); ctx.translate(FIRE, -3); ctx.scale(1 + (S.flare || 0) * 0.25, 1 + (S.flare || 0) * 0.7); ctx.translate(-FIRE, 3)
    flame(ctx, FIRE, -3, 10, 30, 'rgba(216,69,42,0.9)', 0)
    flame(ctx, FIRE - 3, -3, 7, 24, 'rgba(255,138,61,0.95)', 1.7)
    flame(ctx, FIRE + 2, -3, 5, 17, 'rgba(255,207,107,0.95)', 3.1)
    ctx.restore()
    for (const p of S.sparks) { const a = 1 - p.life / p.max; ctx.fillStyle = `rgba(255,${180 + a * 60},120,${a})`; ctx.fillRect(p.x, p.y, 1.3, 1.3) }
    // the robots, cool moonlight on one side and firelight on the other
    for (const b of bots) {
      drawShadow(ctx, b, b.floor)
      drawBot(ctx, b, { t: S.t, glow: 'rgba(170,200,255,0.95)', rim: `rgba(255,160,90,${0.42 * flick})`, rimSide: Math.sign(FIRE - b.x) || 1 })
    }
    // the marshmallow on Antenna's stick
    const st = bots[1].stick
    if (st) {
      ctx.strokeStyle = '#6b4a35'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(st.x0, st.y0); ctx.lineTo(st.x1, st.y1); ctx.stroke()
      const c = st.toast
      ctx.fillStyle = `rgb(${Math.round(lerp(245, 196, c))},${Math.round(lerp(240, 140, c))},${Math.round(lerp(230, 80, c))})`
      rr(ctx, st.x1 - 3.5, st.y1 - 3, 7, 6, 2); ctx.fill()
      if (st.fire) { flame(ctx, st.x1, st.y1 - 2, 3.2, 10, 'rgba(255,150,60,0.95)', 5); flame(ctx, st.x1, st.y1 - 2, 1.8, 6, 'rgba(255,220,120,0.95)', 6) }
    }
    // firelight washes over everything near it
    ctx.save(); ctx.globalCompositeOperation = 'lighter'
    const wash = ctx.createRadialGradient(FIRE, -20, 10, FIRE, -20, 150); wash.addColorStop(0, `rgba(255,130,60,${0.12 * flick})`); wash.addColorStop(1, 'rgba(255,130,60,0)')
    ctx.fillStyle = wash; ctx.beginPath(); ctx.arc(FIRE, -20, 150, 0, TAU); ctx.fill(); ctx.restore()
    ctx.restore()
  }
  S.bots = bots
  return S
})

/* ---------- 02 lanterns ---------- */
stage('cv-lanterns', () => {
  const bots = [bot(0, -170), bot(1, -60), bot(2, 50)]
  bots.forEach((b, i) => { b.cycle = { st: 'wait', t: 1 + i * 2.2 } })
  const S = { ww: 640, hh: 320, floor: 0.66, t: 0, lanterns: [], warm: 900 }
  const WATER = 14
  function startLantern(b) { b.cycle = { st: 'hold', t: 0 } }
  S.update = (dt) => {
    S.t += dt
    for (const b of bots) {
      rest(b, S.t); tickBot(b, dt)
      const c = b.cycle; c.t += dt
      b.lit = 0; b.lantern = null
      b.book = false
      if (c.st === 'wait' && b.i === 2) {
        // the crest robot reads on the dock between lanterns
        b.dy += 9; b.legs = [-18, 18]; b.hl = { x: -14, y: -26 }; b.hr = { x: 14, y: -26 }; b.book = true; b.ly = 0.8; b.lx = 0; b.base = 'focus'
        if (c.t > rnd(9, 14) && c.t > 8) startLantern(b)
      } else if (c.st === 'wait') { b.ly = -0.6; b.lx = Math.sin(S.t * 0.3 + b.i) * 0.6; b.base = 'idle'; if (c.t > rnd(5, 9) && c.t > 3) startLantern(b) }
      else if (c.st === 'hold') {
        b.lit = ease(c.t / 1.6); b.lantern = { x: 0, y: -2 }; b.base = 'focus'; b.ly = 0.6
        if (c.t > 1.8) { c.st = 'raise'; c.t = 0 }
      } else if (c.st === 'raise') {
        const q = ease(c.t / 0.9); b.lit = 1; b.lantern = { x: 0, y: lerp(-2, -96, q) }; b.base = 'happy'; b.ly = -1
        if (c.t > 0.95) {
          S.lanterns.push({ x: b.x, y: b.y - 96, s: 1, ph: rnd(0, TAU), vx: rnd(-6, 6), sp: rnd(13, 19) })
          c.st = 'watch'; c.t = 0
        }
      } else if (c.st === 'watch') { b.base = 'happy'; b.ly = -1; if (c.t > 2.6) { c.st = 'wait'; c.t = 0 } }
      if (b.emoT <= 0) b.emo = b.base
      if (b.lantern) { b.hl = { x: b.lantern.x - 11, y: b.lantern.y - 4 }; b.hr = { x: b.lantern.x + 11, y: b.lantern.y - 4 } }
    }
    for (const l of S.lanterns) { l.y -= l.sp * dt; l.x += (l.vx + Math.sin(S.t * 0.6 + l.ph) * 5) * dt; l.s = Math.max(0.18, l.s - dt * 0.022) }
    S.lanterns = S.lanterns.filter((l) => l.y > -S.v.gy / S.v.s - 40).slice(-36)
  }
  S.ripples = []
  S.hot = () => true
  S.click = (p) => {
    if (p.y > WATER + 4) { S.ripples = S.ripples.filter((q) => S.t - q.t < 2.4).concat({ x: p.x, y: p.y, t: S.t }); bots.forEach((b) => { look(b, p.x, p.y); feel(b, b.i === 2 ? 'wow' : 'happy', 0.9) }); return }
    const free = bots.filter((b) => b.cycle.st === 'wait').sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]
    if (free) startLantern(free)
  }
  function lantern(ctx, x, y, s, lit, t, ph) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s)
    if (lit > 0) {
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 46); g.addColorStop(0, `rgba(255,190,110,${0.45 * lit})`); g.addColorStop(1, 'rgba(255,170,90,0)')
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 46, 0, TAU); ctx.fill()
    }
    const flick = 0.9 + 0.1 * Math.sin(t * 13 + ph)
    const bg = ctx.createLinearGradient(0, -11, 0, 11)
    bg.addColorStop(0, `rgba(255,${200 + 30 * lit},${140 + 40 * lit},${0.35 + 0.6 * lit * flick})`); bg.addColorStop(1, `rgba(230,120,60,${0.3 + 0.6 * lit * flick})`)
    ctx.fillStyle = lit > 0 ? bg : '#cdbfa8'; rr(ctx, -9, -11, 18, 22, 6); ctx.fill()
    ctx.strokeStyle = 'rgba(80,40,20,0.35)'; ctx.lineWidth = 0.8
    for (const lx of [-3, 3]) { ctx.beginPath(); ctx.moveTo(lx, -11); ctx.lineTo(lx, 11); ctx.stroke() }
    ctx.restore()
  }
  S.draw = (ctx, W, H, v) => {
    const hz = v.gy + WATER * v.s
    const sky = ctx.createLinearGradient(0, 0, 0, hz)
    sky.addColorStop(0, '#0b0a14'); sky.addColorStop(0.55, '#24172a'); sky.addColorStop(0.85, '#4a2a2e'); sky.addColorStop(1, '#7a4636')
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, hz)
    const sea = ctx.createLinearGradient(0, hz, 0, H); sea.addColorStop(0, '#2b1b22'); sea.addColorStop(1, '#07070b')
    ctx.fillStyle = sea; ctx.fillRect(0, hz, W, H - hz)
    // horizon glow and its reflection
    const hgw = ctx.createRadialGradient(W * 0.72, hz, 4, W * 0.72, hz, W * 0.4); hgw.addColorStop(0, 'rgba(255,150,90,0.35)'); hgw.addColorStop(1, 'rgba(255,150,90,0)')
    ctx.fillStyle = hgw; ctx.fillRect(0, 0, W, H)
    ctx.strokeStyle = 'rgba(255,170,120,0.12)'; ctx.lineWidth = 1
    for (let k = 0; k < 26; k++) {
      const y = hz + 4 + Math.pow(k / 26, 1.5) * (H - hz), w = (14 + k * 4) * (0.6 + 0.4 * Math.sin(S.t * 0.8 + k))
      ctx.beginPath(); ctx.moveTo(W * 0.72 - w, y); ctx.lineTo(W * 0.72 + w, y); ctx.stroke()
    }
    ctx.save(); ctx.translate(v.cx, v.gy); ctx.scale(v.s, v.s)
    // reflections of free lanterns
    for (const l of S.lanterns) {
      const ry = WATER + (WATER - l.y) * 0.18
      ctx.save(); ctx.globalAlpha = 0.28 * l.s
      ctx.fillStyle = '#ffb36e'
      for (let k = 0; k < 4; k++) { const w = (7 - k) * l.s * 1.4; ctx.fillRect(l.x - w + Math.sin(S.t * 2 + k + l.ph) * 2, ry + k * 5 * l.s, w * 2, 1.6) }
      ctx.restore()
    }
    for (const l of S.lanterns) lantern(ctx, l.x, l.y, l.s, 1, S.t, l.ph)
    for (const q of S.ripples) {
      const age = S.t - q.t
      if (age > 2.4) continue
      for (let k = 0; k < 3; k++) {
        const a = age - k * 0.35; if (a <= 0) continue
        ctx.strokeStyle = `rgba(255,190,140,${0.4 * (1 - a / 2.4)})`; ctx.lineWidth = 0.9
        ctx.beginPath(); ctx.ellipse(q.x, q.y, a * 34, a * 6, 0, 0, TAU); ctx.stroke()
      }
    }
    // dock
    ctx.fillStyle = '#120d10'
    for (const px of [-250, -150, -50, 50, 120]) { rr(ctx, px - 3, 2, 6, 30, 1); ctx.fill() }
    const dg = ctx.createLinearGradient(0, 0, 0, 8); dg.addColorStop(0, '#3a2a26'); dg.addColorStop(1, '#1a1214')
    ctx.fillStyle = dg; rr(ctx, -270, 0, 410, 8, 2); ctx.fill()
    ctx.fillStyle = 'rgba(255,170,120,0.25)'; ctx.fillRect(-270, 0, 410, 0.8)
    for (const b of bots) {
      drawShadow(ctx, b, 0)
      drawBot(ctx, b, { t: S.t, glow: b.lit > 0.2 ? 'rgba(255,190,120,0.95)' : 'rgba(255,210,180,0.7)', rim: `rgba(255,160,110,${0.3 + 0.3 * b.lit})`, rimSide: 1 })
      if (b.lantern) lantern(ctx, b.x + b.lantern.x, b.y + b.lantern.y, 1, b.lit, S.t, b.i)
    }
    ctx.restore()
  }
  S.bots = bots
  return S
})

/* ---------- 04 the garden ---------- */
stage('cv-garden', () => {
  const bots = [bot(0, -120), bot(1, 105, -1), bot(2, 180, -1)]
  const DAY = 52
  const S = { ww: 640, hh: 300, floor: 0.82, t: 0, d: 0.3, g: 0.35, drops: [], flies: [], water: 0, warm: 60 }
  const sk = [ // day phase, top, bottom
    [0, '#03050a', '#0a0f1a'], [0.22, '#151526', '#3d2b3a'], [0.32, '#1a2433', '#3e4f5c'], [0.6, '#1c2836', '#46586a'],
    [0.72, '#231a2b', '#5a3a3c'], [0.82, '#090b14', '#151a28'], [1, '#03050a', '#0a0f1a'],
  ]
  const mix = (a, b, f) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const c = [16, 8, 0].map((s) => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, f))); return `rgb(${c})` }
  const skyAt = (d) => { let k = 1; while (sk[k][0] < d) k++; const f = (d - sk[k - 1][0]) / (sk[k][0] - sk[k - 1][0]); return [mix(sk[k - 1][1], sk[k][1], f), mix(sk[k - 1][2], sk[k][2], f)] }
  const night = () => S.d > 0.8 || S.d < 0.2
  const water = () => { if (!night() && S.water <= 0) S.water = 2.6 }
  for (let k = 0; k < 16; k++) S.flies.push({ a: rnd(0, TAU), r: rnd(30, 130), h: rnd(20, 140), sp: rnd(0.2, 0.6), ph: rnd(0, TAU), x: 0, y: 0 })
  S.update = (dt) => {
    S.t += dt
    const pd = S.d; S.d = S.clock ? S.clock() : (S.d + dt / DAY) % 1
    if (pd < 0.2 && S.d >= 0.2 && S.g >= 1) S.g = 0.12
    bots.forEach((b) => { rest(b, S.t); tickBot(b, dt) })
    const [can, check, sit] = bots
    if (night()) {
      for (const b of bots) { b.dy += 9; b.legs = [-18, 18]; b.hl = { x: -20, y: -12 }; b.hr = { x: 20, y: -12 }; b.base = 'sleep'; b.zzz = true; b.lx = 0; b.ly = 0; b.book = false }
    } else {
      for (const b of bots) b.zzz = false
      sit.book = true
      // watering
      if (S.water <= 0 && Math.random() < dt / 5) water()
      if (S.water > 0) {
        S.water -= dt; can.base = 'focus'; look(can, 0, -10)
        can.tilt = Math.sin(Math.min(1, (2.6 - S.water) / 0.4) * Math.PI / 2) * (S.water > 0.3 ? 1 : S.water / 0.3)
        if (S.water > 0.3 && S.water < 2.2) { S.drops.push({ x: -70, y: -58, vx: rnd(28, 46), vy: rnd(-10, 6) }); S.g = Math.min(1, S.g + dt * 0.03) }
      } else { can.tilt = 0; can.base = 'idle'; can.lx = 0.8; can.ly = -0.3 }
      can.hr = { x: 34, y: -32 - (can.tilt || 0) * 10 }; can.hl = { x: 20, y: -22 }
      // sitter reads, checker measures the plant
      sit.dy += 9; sit.legs = [-18, 18]; sit.hl = { x: -14, y: -26 }; sit.hr = { x: 14, y: -26 }; sit.base = 'focus'; sit.lx = 0; sit.ly = 0.8
      const top = -40 - 120 * S.g
      reachTo(check, -1, 34, top + 18 + Math.sin(S.t * 0.8) * 10, 60); look(check, 10, top + 20)
      check.base = S.g > 0.85 ? 'happy' : 'idle'
    }
    bots.forEach((b) => { if (b.emoT <= 0) b.emo = b.base })
    for (const d of S.drops) { d.vy += 260 * dt; d.x += d.vx * dt; d.y += d.vy * dt }
    S.drops = S.drops.filter((d) => d.y < -26)
    for (const f of S.flies) { f.a += f.sp * dt; f.x = Math.cos(f.a) * f.r; f.y = -f.h + Math.sin(S.t * 1.3 + f.ph) * 12 }
  }
  S.click = (p) => {
    if (night()) for (let k = 0; k < 6; k++) S.flies.push({ a: rnd(0, TAU), r: rnd(10, 40), h: -p.y, sp: rnd(0.5, 1), ph: rnd(0, TAU), x: p.x, y: p.y, cx: p.x })
    else water()
    S.flies = S.flies.slice(-34)
  }
  function plant(ctx) {
    const g = S.g, h = 18 + 120 * g, sway = Math.sin(S.t * 0.9) * 4 * g
    ctx.strokeStyle = '#6f9a6a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(0, -30); ctx.quadraticCurveTo(-6, -30 - h * 0.5, sway, -30 - h); ctx.stroke()
    const leaves = Math.floor(g * 7)
    for (let k = 0; k < leaves; k++) {
      const q = (k + 1) / 8, y = -30 - h * q, x = lerp(-3, sway, q) - 3 * (1 - q), s = k % 2 ? 1 : -1, grow = clamp(g * 7 - k, 0, 1)
      ctx.save(); ctx.translate(x, y); ctx.rotate(s * (0.7 + Math.sin(S.t + k) * 0.08)); ctx.scale(grow, grow)
      const lg = ctx.createLinearGradient(0, 0, 0, -18); lg.addColorStop(0, '#4f7d55'); lg.addColorStop(1, '#93c08c')
      ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(9, -9, 0, -20); ctx.quadraticCurveTo(-9, -9, 0, 0); ctx.fill(); ctx.restore()
    }
    if (g > 0.85) {
      const o = ease((g - 0.85) / 0.15), cx = sway, cy = -30 - h
      ctx.save(); ctx.translate(cx, cy)
      if (night()) { ctx.shadowColor = '#ffd6e8'; ctx.shadowBlur = 14 }
      for (let k = 0; k < 6; k++) { ctx.rotate(TAU / 6); ctx.fillStyle = '#f2d4dc'; ctx.beginPath(); ctx.ellipse(0, -7 * o, 3.6 * o, 7 * o, 0, 0, TAU); ctx.fill() }
      ctx.fillStyle = '#f0c46a'; ctx.beginPath(); ctx.arc(0, 0, 3.4 * o, 0, TAU); ctx.fill(); ctx.restore()
    }
  }
  S.draw = (ctx, W, H, v) => {
    const [top, bot2] = skyAt(S.d)
    const sky = ctx.createLinearGradient(0, 0, 0, v.gy); sky.addColorStop(0, top); sky.addColorStop(1, bot2)
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H)
    // sun by day, moon by night, on one arc
    const day = !night(), q = day ? (S.d - 0.2) / 0.6 : ((S.d + 0.2) % 1) / 0.4
    const bx = lerp(W * 0.1, W * 0.9, q), by = v.gy - Math.sin(Math.PI * q) * v.gy * 0.75
    const br = Math.max(9, H * 0.04)
    const sg = ctx.createRadialGradient(bx, by, br * 0.5, bx, by, br * 6); sg.addColorStop(0, day ? 'rgba(255,220,170,0.25)' : 'rgba(200,215,255,0.14)'); sg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = day ? '#ffe2b4' : '#e3e8f2'; ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill()
    ctx.fillStyle = '#07090b'; ctx.fillRect(0, v.gy, W, H - v.gy)
    ctx.save(); ctx.translate(v.cx, v.gy); ctx.scale(v.s, v.s)
    const X = W / v.s
    const fl = ctx.createLinearGradient(-X / 2, 0, X / 2, 0)
    fl.addColorStop(0, 'rgba(110,120,124,0)'); fl.addColorStop(0.5, 'rgba(110,120,124,0.8)'); fl.addColorStop(1, 'rgba(110,120,124,0)')
    ctx.fillStyle = fl; ctx.fillRect(-X / 2, 0, X, 1.3)
    plant(ctx)
    // pot
    const pg = ctx.createLinearGradient(0, -32, 0, 0); pg.addColorStop(0, '#a56a4f'); pg.addColorStop(1, '#6b3f2e')
    ctx.fillStyle = pg; ctx.beginPath(); ctx.moveTo(-22, -30); ctx.lineTo(22, -30); ctx.lineTo(17, 0); ctx.lineTo(-17, 0); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#b87a5c'; rr(ctx, -25, -34, 50, 7, 2); ctx.fill()
    ctx.fillStyle = 'rgba(190,225,255,0.8)'
    for (const d of S.drops) { ctx.beginPath(); ctx.ellipse(d.x, d.y, 1.3, 2.4, 0, 0, TAU); ctx.fill() }
    for (const b of bots) {
      drawShadow(ctx, b, 0)
      drawBot(ctx, b, { t: S.t, glow: night() ? 'rgba(200,215,255,0.8)' : 'rgba(255,230,190,0.8)', rim: night() ? 'rgba(180,200,255,0.18)' : 'rgba(255,220,170,0.28)', rimSide: -1 })
      if (b === bots[0] && !night()) {
        // watering can
        ctx.save(); ctx.translate(b.x + b.hr.x + 4, b.y + b.hr.y + 4); ctx.rotate((b.tilt || 0) * 0.55)
        ctx.fillStyle = '#7f9aa3'; rr(ctx, -6, -8, 20, 15, 3); ctx.fill()
        ctx.strokeStyle = '#7f9aa3'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(13, -2); ctx.lineTo(28, -12); ctx.stroke()
        ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(4, -9, 6, Math.PI, TAU); ctx.stroke(); ctx.restore()
      }
      if (b === bots[1] && !night()) { ctx.fillStyle = '#e6dccb'; rr(ctx, b.x - 18, b.y + b.dy - 34, 22, 14, 1.5); ctx.fill(); ctx.fillStyle = '#b9ad98'; ctx.fillRect(b.x - 7.6, b.y + b.dy - 34, 0.8, 14) }
    }
    if (night()) {
      for (const f of S.flies) {
        const x = (f.cx || 0) + f.x, y = f.y, a = 0.5 + 0.5 * Math.sin(S.t * 3 + f.ph)
        const fg = ctx.createRadialGradient(x, y, 0, x, y, 9); fg.addColorStop(0, `rgba(230,255,160,${0.9 * a})`); fg.addColorStop(1, 'rgba(230,255,160,0)')
        ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill()
      }
    }
    ctx.restore()
  }
  S.bots = bots
  return S
})

/* ---------- 05 paper planes ---------- */
stage('cv-planes', () => {
  const thrower = bot(0, -230), judge = bot(1, 0), catcher = bot(2, 230, -1)
  const bots = [thrower, judge, catcher]
  const S = { ww: 700, hh: 300, floor: 0.84, t: 0, st: 'take', k: 0, plane: null, floorPlanes: [], card: null, target: null, warm: 120 }
  const bez = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d }
  function launch() {
    const tgt = S.target
    const loop = tgt ? 1 : Math.random() < 0.45 ? 1 : 0
    const miss = !tgt && Math.random() < 0.3
    const end = tgt ? { x: tgt.x, y: Math.min(-8, tgt.y) } : miss ? { x: rnd(110, 200), y: -4 } : { x: 205, y: -62 }
    S.plane = { t: 0, dur: 2.6 + loop * 0.8, loop, miss, end, trail: [], ang: 0, x: -205, y: -70, target: !!tgt }
    S.target = null
  }
  function planePos(p) {
    const q = ease(Math.min(1, p.t / p.dur) * 0.98 + 0.02 * Math.min(1, p.t / p.dur))
    let x = bez(-205, -90, p.end.x - 120, p.end.x, q), y = bez(-70, -190, -170, p.end.y, q)
    if (p.loop) { const a = clamp((q - 0.35) / 0.3, 0, 1) * TAU; x += Math.sin(a) * 34 - (a > 0 ? 0 : 0); y += -(1 - Math.cos(a)) * 34 }
    return { x, y }
  }
  S.update = (dt) => {
    S.t += dt; S.k += dt
    bots.forEach((b) => { rest(b, S.t); tickBot(b, dt) })
    // thrower
    if (S.st === 'take') { thrower.base = 'idle'; reachTo(thrower, -1, -262, -8); reachTo(thrower, 1, -258, -8); if (S.k > 0.7) { S.st = 'fold'; S.k = 0 } }
    else if (S.st === 'fold') { thrower.base = 'focus'; thrower.ly = 0.8; const j = Math.sin(S.t * 16) * 3; thrower.hl = { x: -12, y: -14 + j }; thrower.hr = { x: 12, y: -14 - j }; if (S.k > 1.5) { S.st = 'aim'; S.k = 0 } }
    else if (S.st === 'aim') { thrower.base = 'focus'; thrower.lx = 1; thrower.ly = -0.6; thrower.hr = { x: -10, y: -58 }; thrower.dy -= 2; if (S.k > 0.5) { S.st = 'fly'; S.k = 0; launch(); thrower.hr = { x: 40, y: -50 } } }
    else if (S.st === 'fly') { thrower.base = 'happy'; if (S.k < 0.3) thrower.hr = { x: 40, y: -50 } }
    else if (S.st === 'rest') { thrower.base = 'idle'; if (S.k > 1.6) { S.st = 'take'; S.k = 0 } }
    // plane
    const p = S.plane
    if (p) {
      p.t += dt
      const pos = planePos(p), prev = { x: p.x, y: p.y }
      p.x = pos.x; p.y = pos.y; p.ang = Math.atan2(p.y - prev.y, p.x - prev.x)
      p.trail.push({ x: p.x, y: p.y }); if (p.trail.length > 46) p.trail.shift()
      for (const b of bots) look(b, p.x, p.y)
      const close = p.t / p.dur > 0.72
      if (!p.miss && !p.target && close) { reachTo(catcher, -1, p.x, p.y, 60); reachTo(catcher, 1, p.x, p.y, 60); catcher.base = 'focus' }
      if (p.t >= p.dur) {
        const loops = p.loop ? 2 : 0
        if (p.miss || p.target) { S.floorPlanes.push({ x: p.x, y: Math.min(-2, p.y), ang: 0, life: 9, slide: 22 }); feel(catcher, p.target ? 'wow' : 'sad', 1.4); S.card = { n: p.target ? 9 : 5 + Math.floor(Math.random() * 2), t: 0 } }
        else { feel(catcher, 'happy', 1.6); catcher.hop = 1; S.card = { n: Math.min(10, 7 + loops + Math.floor(Math.random() * 2)), t: 0 } }
        S.plane = null; S.st = 'rest'; S.k = 0
      }
    } else { thrower.lx = 0.3; catcher.lx = -0.4; catcher.ly = 0; catcher.base = 'idle' }
    // judge with a score card
    if (S.card) {
      S.card.t += dt; judge.hl = { x: -9, y: -82 }; judge.hr = { x: 9, y: -82 }; judge.base = S.card.n >= 8 ? 'happy' : 'idle'
      if (S.card.t > 2.2) S.card = null
    } else { judge.base = 'idle' }
    for (const f of S.floorPlanes) { if (f.slide > 0) { f.x += f.slide * dt; f.slide = Math.max(0, f.slide - 40 * dt); f.y = Math.min(-2, f.y + 60 * dt) } f.life -= dt }
    S.floorPlanes = S.floorPlanes.filter((f) => f.life > 0).slice(-6)
    bots.forEach((b) => { if (b.emoT <= 0) b.emo = b.base })
  }
  S.click = (p) => { S.target = { x: clamp(p.x, -100, 320), y: clamp(p.y, -220, -10) }; if (S.st === 'take' || S.st === 'rest') { S.st = 'fold'; S.k = 1 } }
  function drawPlane(ctx, x, y, ang, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s)
    ctx.fillStyle = '#f2f4f2'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-10, -7); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#c9cfcc'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-6, 0); ctx.lineTo(-10, 5); ctx.closePath(); ctx.fill()
    ctx.restore()
  }
  S.draw = (ctx, W, H, v) => {
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0b0e12'); bg.addColorStop(1, '#14191d')
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H)
    ctx.save(); ctx.translate(v.cx, v.gy); ctx.scale(v.s, v.s)
    const X = W / v.s
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-X, 0, 2 * X, 400)
    ctx.fillStyle = 'rgba(140,150,154,0.5)'; ctx.fillRect(-X, 0, 2 * X, 1.2)
    // paper stack
    for (let k = 0; k < 5; k++) { ctx.fillStyle = k % 2 ? '#e8ebe8' : '#d7dbd8'; rr(ctx, -278 + k * 0.6, -3 - k * 2.2, 30, 2.4, 0.6); ctx.fill() }
    for (const f of S.floorPlanes) { ctx.save(); ctx.globalAlpha = Math.min(1, f.life / 2); drawPlane(ctx, f.x, f.y, 0.08, 0.9); ctx.restore() }
    if (S.plane) {
      const tr = S.plane.trail
      ctx.setLineDash([2, 6]); ctx.strokeStyle = 'rgba(230,236,236,0.28)'; ctx.lineWidth = 1.2
      ctx.beginPath(); tr.forEach((q, k) => (k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke(); ctx.setLineDash([])
    }
    for (const b of bots) { drawShadow(ctx, b, 0); drawBot(ctx, b, { t: S.t, glow: 'rgba(210,235,255,0.85)', rim: 'rgba(255,255,255,0.16)', rimSide: -1 }) }
    // sheet being folded
    if (S.st === 'fold' || S.st === 'aim') {
      const q = S.st === 'aim' ? 1 : ease(S.k / 1.5)
      const hx = S.st === 'aim' ? thrower.x - 10 : thrower.x, hy = S.st === 'aim' ? -62 : -16
      if (q < 0.6) { ctx.fillStyle = '#eef1ee'; rr(ctx, hx - 12 * (1 - q * 0.6), hy - 9 * (1 - q * 0.7), 24 * (1 - q * 0.6), 16 * (1 - q * 0.7), 1); ctx.fill() }
      else drawPlane(ctx, hx, hy, S.st === 'aim' ? -0.3 : 0)
    } else if (S.st === 'take' && S.k > 0.4) { ctx.fillStyle = '#eef1ee'; rr(ctx, thrower.x - 34, -14, 28, 2.4, 0.6); ctx.fill() }
    if (S.plane) drawPlane(ctx, S.plane.x, S.plane.y, S.plane.ang)
    if (S.card) {
      const up = ease(S.card.t / 0.3)
      ctx.save(); ctx.translate(judge.x, judge.y - 70 - 26 * up)
      ctx.fillStyle = '#f2f1ea'; rr(ctx, -20, -26, 40, 30, 3); ctx.fill()
      ctx.fillStyle = '#20262a'; ctx.font = '600 22px "Cormorant Garamond", Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(String(S.card.n), 0, -10); ctx.restore()
    }
    ctx.restore()
  }
  S.bots = bots
  return S
})

/* ---------- shared bits for the personal scenes ---------- */
// sets a hand from a world position (hands are stored relative to the robot)
function handAt(b, side, wx, wy) { const h = { x: wx - b.x, y: wy - b.y }; if (side < 0) b.hl = h; else b.hr = h }
function floatTags(S, dt) { for (const g of S.tags) g.t += dt; S.tags = S.tags.filter((g) => g.t < 2.2) }
function drawTags(ctx, S) {
  ctx.save(); ctx.font = '500 10px "IBM Plex Mono", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  for (const g of S.tags) {
    const y = g.y - g.t * 9, w = ctx.measureText(g.text).width + 14
    ctx.globalAlpha = Math.min(1, g.t * 5, (2.2 - g.t) * 1.6)
    ctx.fillStyle = 'rgba(10,9,8,0.82)'; rr(ctx, g.x - w / 2, y - 8, w, 16, 8); ctx.fill()
    ctx.fillStyle = '#ecd3aa'; ctx.fillText(g.text, g.x, y + 0.5)
  }
  ctx.restore()
}
function wisps(ctx, x, y, t, a = 0.2) {
  ctx.save(); ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 1.1; ctx.lineCap = 'round'
  for (let k = 0; k < 2; k++) {
    const ph = t * 1.6 + k * 2.4
    ctx.beginPath()
    for (let s = 0; s <= 10; s++) { const yy = y - s * 1.6, xx = x + (k ? 3 : -2) + Math.sin(ph + s * 0.55) * 1.8; s ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy) }
    ctx.stroke()
  }
  ctx.restore()
}
function heart(ctx, s) {
  ctx.beginPath(); ctx.moveTo(0, s * 0.9)
  ctx.bezierCurveTo(-s * 1.4, -s * 0.1, -s * 0.6, -s * 1.1, 0, -s * 0.35)
  ctx.bezierCurveTo(s * 0.6, -s * 1.1, s * 1.4, -s * 0.1, 0, s * 0.9); ctx.fill()
}
function mug(ctx, x, y, t, tint = '#d9d3c7') {
  ctx.fillStyle = tint; rr(ctx, x - 6, y - 12, 12, 12, 2.5); ctx.fill()
  ctx.strokeStyle = tint; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(x + 7, y - 6.5, 3, -Math.PI / 2, Math.PI / 2); ctx.stroke()
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x - 6, y - 4, 12, 1)
  wisps(ctx, x, y - 14, t, 0.14)
}

/* ---------- 06 dialing in ---------- */
stage('cv-espresso', () => {
  const C = -14, GROUP = -95, GRIND = -262
  const barista = bot(0, -212), latte = bot(2, 34), taster = bot(1, 222)
  const bots = [barista, latte, taster]
  bots.forEach((b) => (b.floor = -12))
  const S = { ww: 640, hh: 262, floor: 0.8, t: 0, warm: 420, st: 'grind', k: 0, once: false,
    grind: 3, ideal: 1, dial: 3, bar: 0, timer: 0, shot: 28, verdict: '', flow: 0, milk: 0,
    pf: { x: GRIND, y: -44, hd: 1, fill: 0, mound: 0 }, tamper: null, cup: null, pitcher: { x: 24, y: C, tilt: 0 },
    tags: [], grounds: [] }
  const go = (st) => { S.st = st; S.k = 0; S.once = false }
  const tag = (x, y, text) => S.tags.push({ x, y, text, t: 0 })
  const shotSecs = () => clamp(28 - (S.grind - S.ideal) * 6, 12, 46)
  const glide = (b, x, dt) => { b.x = lerp(b.x, x, 1 - Math.exp(-dt * 6)) }

  S.update = (dt) => {
    S.t += dt; S.k += dt
    const k = S.k, pf = S.pf
    for (const b of bots) { rest(b, S.t); tickBot(b, dt); b.base = 'idle' }
    S.dial = lerp(S.dial, S.grind, 1 - Math.exp(-dt * 8))
    let barTarget = 0
    S.flow = 0; S.milk = 0
    latte.lx = -0.6; latte.ly = 0.2; taster.lx = -0.8; taster.ly = 0.1
    S.pitcher = { x: 24, y: C, tilt: 0 }
    switch (S.st) {
      case 'grind': {
        glide(barista, -212, dt)
        Object.assign(pf, { x: GRIND, y: -44, hd: 1, fill: clamp(k / 2.1, 0, 1) }); pf.mound = pf.fill
        handAt(barista, -1, GRIND + 22, -44); handAt(barista, 1, GRIND + 19, -73 + Math.sin(S.t * 40) * 0.6)
        barista.lx = -1; barista.ly = 0.4; barista.base = 'focus'
        if (k < 2.1 && Math.random() < dt * 45) S.grounds.push({ x: GRIND + rnd(-1.2, 1.2), y: -56, vy: rnd(10, 30) })
        if (k > 2.5) go('tamp')
        break
      }
      case 'tamp': {
        glide(barista, -205, dt)
        Object.assign(pf, { x: -230, y: C - 4, hd: 1 })
        const push = Math.sin(clamp(k / 1.1, 0, 1) * Math.PI)
        pf.mound = lerp(1, 0.25, clamp(k / 0.6, 0, 1))
        S.tamper = { x: pf.x, y: pf.y - 13 + push * 5 }
        handAt(barista, -1, pf.x + 22, pf.y); handAt(barista, 1, pf.x + 1, S.tamper.y - 7)
        barista.ly = 1; barista.lx = -0.5; barista.base = 'focus'
        if (k > 1.35) { S.tamper = null; go('lock') }
        break
      }
      case 'lock': {
        const q = ease(k / 0.9)
        barista.x = lerp(-205, -178, q)
        Object.assign(pf, { x: lerp(-230, GROUP, q), y: lerp(C - 4, -56, q) - Math.sin(q * Math.PI) * 10, hd: lerp(1, -1, q) })
        handAt(barista, 1, pf.x + pf.hd * 22, pf.y)
        barista.lx = 1; barista.ly = 0
        if (k > 1.0) { S.shot = shotSecs(); S.cup = { x: GROUP, y: C, fill: 0, art: 0, a: 0 }; go('pull') }
        break
      }
      case 'pull': {
        const dur = S.shot / 8
        Object.assign(pf, { x: GROUP, y: -56, hd: -1 }); barista.x = -178
        handAt(barista, 1, GROUP - 22, -55)
        barista.lx = 0.9; barista.ly = 0.6; barista.base = 'focus'
        S.cup.a = Math.min(1, k * 4)
        S.flow = k > 0.35 && k < dur ? 1 : 0
        S.cup.fill = clamp((k - 0.35) / (dur - 0.35), 0, 1)
        S.timer = clamp(k * 8, 0, S.shot)
        if (k < dur) barTarget = 9
        latte.lx = -1; latte.ly = 0.5
        if (k > dur + 0.5) go('pass')
        break
      }
      case 'pass': {
        const q = ease(k / 1.0)
        S.cup.x = lerp(GROUP, 2, q)
        barista.lx = 1; barista.base = 'happy'
        if (q < 0.5) handAt(barista, 1, S.cup.x - 12, C - 7)
        if (q > 0.4) handAt(latte, -1, S.cup.x + 12, C - 7)
        latte.lx = -0.8; latte.ly = 0.7
        if (k > 1.15) go('pour')
        break
      }
      case 'pour': {
        const tilt = Math.min(1, k / 0.5) * (k < 2.3 ? 1 : Math.max(0, 1 - (k - 2.3) / 0.35))
        S.pitcher = { x: 15, y: lerp(C, -34, Math.min(1, k / 0.4)), tilt }
        S.milk = tilt > 0.6 && k > 0.45 && k < 2.3 ? 1 : 0
        S.cup.art = ease(clamp((k - 0.5) / 1.7, 0, 1))
        latte.lx = -0.8; latte.ly = 0.9; latte.base = 'focus'
        barista.lx = 1; barista.ly = 0.5
        if (k > 2.8) go('serve')
        break
      }
      case 'serve': {
        const q = ease(k / 1.3)
        S.cup.x = lerp(2, 196, q)
        if (q < 0.35) handAt(latte, 1, S.cup.x - 12, C - 7)
        latte.lx = 1; latte.base = 'happy'; taster.lx = -1; taster.ly = 0.6
        if (k > 1.45) go('sip')
        break
      }
      case 'sip': {
        const up = k < 1.4 ? ease(k / 0.6) : 1 - ease((k - 1.4) / 0.6)
        S.cup.x = lerp(196, 211, up); S.cup.y = lerp(C, -27, up)
        handAt(taster, -1, S.cup.x + 12, S.cup.y - 6)
        taster.ly = 0.5; taster.lx = -0.2
        barista.lx = 1; latte.lx = 1; latte.ly = 0
        if (k > 1.25 && !S.once) {
          S.once = true
          const d = S.grind - S.ideal
          S.verdict = d > 0 ? 'sour' : d < 0 ? 'bitter' : 'perfect'
          if (d === 0) { feel(taster, 'happy', 2.6); taster.hop = 1; feel(barista, 'happy', 2.4); feel(latte, 'happy', 2.4) }
          else if (d > 0) { feel(taster, 'sad', 2.2); feel(barista, 'wow', 1) }
          else { feel(taster, 'wow', 2.2); feel(barista, 'sad', 1.2) }
          tag(222, -98, `${S.verdict} · ${Math.round(S.shot)}s`)
        }
        if (k > 2.4) { S.cup = null; go('adjust') }
        break
      }
      case 'adjust': {
        glide(barista, -212, dt)
        handAt(barista, -1, GRIND + 4 + Math.sin(k * 9) * 1.5, -82)
        barista.lx = -1; barista.ly = 0.2; barista.base = 'focus'
        if (k > 0.75 && !S.once) {
          S.once = true
          if (S.verdict === 'perfect') {
            let n = S.grind; while (n === S.grind) n = S.grind + Math.round(rnd(-2, 2))
            S.ideal = n; tag(GRIND, -138, 'new bag of beans')
          } else {
            const dir = S.verdict === 'sour' ? -1 : 1
            S.grind += dir; tag(GRIND, -138, dir < 0 ? 'grind finer' : 'grind coarser')
          }
        }
        if (k > 1.6) go('grind')
        break
      }
    }
    if (S.st !== 'pass') { const P = pitcherAt(S.pitcher); handAt(latte, -1, P.handle.x, P.handle.y) }
    S.bar = lerp(S.bar, barTarget, 1 - Math.exp(-dt * 5))
    if (S.st !== 'pull' && S.st !== 'pass') S.timer = Math.max(0, S.timer - dt * 20)
    for (const g of S.grounds) { g.vy += 320 * dt; g.y += g.vy * dt }
    S.grounds = S.grounds.filter((g) => g.y < -47)
    for (const b of bots) if (b.emoT <= 0) b.emo = b.base
    floatTags(S, dt)
  }
  S.click = (p) => {
    const d = p.x < 0 ? -1 : 1
    S.grind = clamp(S.grind + d, S.ideal - 3, S.ideal + 3)
    feel(barista, 'wow', 0.8)
    tag(GRIND, -138, d < 0 ? 'grind finer' : 'grind coarser')
  }

  function grinder(ctx) {
    const x = GRIND, buzz = S.st === 'grind' && S.k < 2.1 ? Math.sin(S.t * 90) * 0.35 : 0
    ctx.save(); ctx.translate(buzz, 0)
    ctx.fillStyle = '#1b1d1f'; rr(ctx, x - 17, -60, 9, 46, 2); ctx.fill()
    ctx.fillStyle = '#202325'; rr(ctx, x - 19, C - 5, 38, 5, 2); ctx.fill()
    // hopper with beans
    ctx.beginPath(); ctx.moveTo(x - 16, -130); ctx.lineTo(x + 16, -130); ctx.lineTo(x + 7, -101); ctx.lineTo(x - 7, -101); ctx.closePath()
    ctx.fillStyle = 'rgba(190,210,220,0.10)'; ctx.fill(); ctx.strokeStyle = 'rgba(220,230,235,0.32)'; ctx.lineWidth = 1; ctx.stroke()
    ctx.fillStyle = '#5a3720'
    for (let j = 0; j < 22; j++) { const bx = x + ((j * 37) % 23) - 11.5 + (j % 3), by = -103 - ((j * 13) % 14); if (Math.abs(bx - x) < 6 + (-101 - by) * 0.32) { ctx.beginPath(); ctx.ellipse(bx, by, 2, 1.4, j, 0, TAU); ctx.fill() } }
    const g = ctx.createLinearGradient(x - 18, 0, x + 18, 0); g.addColorStop(0, '#1a1c1e'); g.addColorStop(0.4, '#43494c'); g.addColorStop(1, '#141618')
    ctx.fillStyle = g; rr(ctx, x - 17, -101, 34, 43, 6); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x - 11, -100.5, 22, 0.8)
    ctx.fillStyle = '#2c2f31'; rr(ctx, x - 4, -60, 8, 4, 1); ctx.fill()
    // grind dial
    const ang = -Math.PI / 2 + S.dial * 0.55
    ctx.fillStyle = '#c9a36a'; ctx.beginPath(); ctx.arc(x, -82, 7, 0, TAU); ctx.fill()
    ctx.fillStyle = 'rgba(255,240,210,0.35)'; ctx.beginPath(); ctx.arc(x - 1.5, -83.5, 3, 0, TAU); ctx.fill()
    ctx.strokeStyle = '#2a1d10'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, -82); ctx.lineTo(x + Math.cos(ang) * 5.5, -82 + Math.sin(ang) * 5.5); ctx.stroke()
    ctx.restore()
  }
  function machine(ctx) {
    const x0 = -150, x1 = -40, top = -114
    ctx.fillStyle = '#26292b'; ctx.fillRect(x0 + 8, -66, x1 - x0 - 16, C + 66)
    const side = ctx.createLinearGradient(0, -70, 0, C); side.addColorStop(0, '#d6dada'); side.addColorStop(1, '#6f7679')
    ctx.fillStyle = side; rr(ctx, x0, -72, 12, C + 72, 3); ctx.fill(); rr(ctx, x1 - 12, -72, 12, C + 72, 3); ctx.fill()
    const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#80878a'); g.addColorStop(0.35, '#eceeee'); g.addColorStop(1, '#858c8f')
    ctx.fillStyle = g; rr(ctx, x0, top, x1 - x0, 50, 7); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(x0 + 8, top + 1, x1 - x0 - 16, 1)
    // cups warming on top
    for (const cx of [-134, -121, -108]) { ctx.fillStyle = '#e9e6de'; rr(ctx, cx - 5, top - 9, 10, 9, 2); ctx.fill() }
    // pressure gauge
    const gx = -126, gy = -92
    ctx.fillStyle = '#16191b'; ctx.beginPath(); ctx.arc(gx, gy, 10.5, 0, TAU); ctx.fill()
    ctx.fillStyle = '#efe9dc'; ctx.beginPath(); ctx.arc(gx, gy, 9, 0, TAU); ctx.fill()
    ctx.strokeStyle = '#b2532e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(gx, gy, 6.8, Math.PI * 0.75 + (8 / 12) * Math.PI * 1.5, Math.PI * 0.75 + (10 / 12) * Math.PI * 1.5); ctx.stroke()
    const na = Math.PI * 0.75 + (S.bar / 12) * Math.PI * 1.5
    ctx.strokeStyle = '#1b1d1f'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + Math.cos(na) * 7, gy + Math.sin(na) * 7); ctx.stroke()
    // shot timer
    ctx.fillStyle = '#0b0d0e'; rr(ctx, -78, -100, 28, 15, 3); ctx.fill()
    ctx.save(); ctx.font = '500 10px "IBM Plex Mono", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillStyle = '#a6eaa2'; ctx.shadowColor = 'rgba(140,240,140,0.8)'; ctx.shadowBlur = 6
    ctx.fillText(String(Math.floor(S.timer)).padStart(2, '0'), -64, -92); ctx.restore()
    // group head, tray, wand
    ctx.fillStyle = '#a9b0b2'; rr(ctx, GROUP - 13, -66, 26, 8, 2); ctx.fill()
    ctx.fillStyle = '#3a3f41'; rr(ctx, x0 + 10, C - 4, x1 - x0 - 20, 4, 1.5); ctx.fill()
    ctx.strokeStyle = '#c3c8c9'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1 - 4, -70); ctx.lineTo(x1 + 5, -40); ctx.stroke()
  }
  function porta(ctx, p) {
    ctx.save(); ctx.translate(p.x, p.y)
    ctx.strokeStyle = '#141414'; ctx.lineWidth = 4.6; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(p.hd * 8, 0.5); ctx.lineTo(p.hd * 24, 2); ctx.stroke()
    const g = ctx.createLinearGradient(-9, 0, 9, 0); g.addColorStop(0, '#7d8487'); g.addColorStop(0.45, '#e4e7e7'); g.addColorStop(1, '#73797c')
    ctx.fillStyle = g; rr(ctx, -9, -3, 18, 7, 2.5); ctx.fill()
    if (p.fill > 0) { ctx.fillStyle = '#4b2d19'; ctx.beginPath(); ctx.ellipse(0, -2.6, 8 * Math.min(1, 0.4 + p.fill * 0.6), 0.6 + p.mound * 3.2, 0, Math.PI, 0); ctx.fill() }
    ctx.restore()
  }
  function cup(ctx, c) {
    ctx.save(); ctx.globalAlpha = c.a; ctx.translate(c.x, c.y)
    ctx.fillStyle = '#d6d3cb'; ctx.beginPath(); ctx.ellipse(0, 0, 13, 2.4, 0, 0, TAU); ctx.fill()
    ctx.strokeStyle = '#ecebe6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(9.4, -6.5, 3.4, -Math.PI / 2, Math.PI / 2); ctx.stroke()
    const g = ctx.createLinearGradient(-9, 0, 9, 0); g.addColorStop(0, '#cbc8c0'); g.addColorStop(0.4, '#fbfaf6'); g.addColorStop(1, '#b9b6ae')
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(9, -12); ctx.quadraticCurveTo(8.6, -1, 4, -0.6); ctx.lineTo(-4, -0.6); ctx.quadraticCurveTo(-8.6, -1, -9, -12); ctx.fill()
    ctx.fillStyle = '#f4f3ee'; ctx.beginPath(); ctx.ellipse(0, -12, 9, 3, 0, 0, TAU); ctx.fill()
    if (c.fill > 0) {
      const r = 7.6 * (0.45 + c.fill * 0.55)
      ctx.fillStyle = c.art > 0.02 ? '#c4915f' : `rgb(${lerp(60, 170, c.fill) | 0},${lerp(32, 112, c.fill) | 0},${lerp(16, 62, c.fill) | 0})`
      ctx.beginPath(); ctx.ellipse(0, -12, r, r * 0.33, 0, 0, TAU); ctx.fill()
      if (c.art > 0.02) { ctx.save(); ctx.translate(0, -12); ctx.scale(1, 0.36); ctx.fillStyle = '#f7f0e3'; heart(ctx, 5.2 * c.art); ctx.restore() }
      if (c.fill > 0.6) wisps(ctx, 0, -16, S.t, 0.16 * c.a)
    }
    ctx.restore()
  }
  function pitcherAt(p) {
    const a = -p.tilt * 1.05, cx = p.x, cy = p.y - 8
    const rot = (x, y) => ({ x: cx + x * Math.cos(a) - y * Math.sin(a), y: cy + x * Math.sin(a) + y * Math.cos(a) })
    return { a, cx, cy, spout: rot(-9, -10), handle: rot(11, 0) }
  }
  function pitcher(ctx, p) {
    const P = pitcherAt(p)
    ctx.save(); ctx.translate(P.cx, P.cy); ctx.rotate(P.a)
    const g = ctx.createLinearGradient(-7, 0, 7, 0); g.addColorStop(0, '#899092'); g.addColorStop(0.45, '#f0f2f2'); g.addColorStop(1, '#7c8386')
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(-9.5, -10); ctx.lineTo(6, -8); ctx.lineTo(7, 8); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill()
    ctx.strokeStyle = '#a0a7a9'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(7.5, 0, 4, -Math.PI / 2, Math.PI / 2); ctx.stroke()
    ctx.restore()
    return P
  }

  S.draw = (ctx, W, H, v) => {
    const wall = ctx.createLinearGradient(0, 0, 0, H); wall.addColorStop(0, '#1b140f'); wall.addColorStop(1, '#0b0807')
    ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H)
    ctx.save(); ctx.translate(v.cx, v.gy); ctx.scale(v.s, v.s)
    const X = W / v.s / 2 + 10
    // morning window and its light
    const sky = ctx.createLinearGradient(0, -250, 0, -112); sky.addColorStop(0, 'rgba(160,190,210,0.55)'); sky.addColorStop(1, 'rgba(250,215,160,0.6)')
    ctx.fillStyle = sky; rr(ctx, 70, -250, 190, 138, 3); ctx.fill()
    ctx.fillStyle = '#1b140f'; ctx.fillRect(163, -250, 4, 138); ctx.fillRect(70, -183, 190, 4)
    ctx.fillStyle = 'rgba(255,225,170,0.05)'
    ctx.beginPath(); ctx.moveTo(70, -112); ctx.lineTo(260, -112); ctx.lineTo(140, C); ctx.lineTo(-90, C); ctx.closePath(); ctx.fill()
    // shelf: beans and cups
    ctx.fillStyle = '#3a291d'; ctx.fillRect(-X, -160, 300 - (320 - X) + 20, 4)
    for (let j = 0; j < 6; j++) {
      const sx = -300 + j * 34
      if (j % 2) { ctx.fillStyle = '#e8e3d8'; rr(ctx, sx, -172, 11, 12, 2); ctx.fill() }
      else { ctx.fillStyle = '#5c3b24'; rr(ctx, sx - 2, -184, 16, 24, 3); ctx.fill(); ctx.fillStyle = '#d9b98a'; ctx.fillRect(sx + 1, -176, 10, 6) }
    }
    // pendant lamp
    ctx.strokeStyle = '#2a201a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-95, -400); ctx.lineTo(-95, -200); ctx.stroke()
    const lg = ctx.createRadialGradient(-95, -190, 2, -95, -190, 120); lg.addColorStop(0, 'rgba(255,200,130,0.30)'); lg.addColorStop(1, 'rgba(255,200,130,0)')
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(-95, -190, 120, 0, TAU); ctx.fill()
    ctx.fillStyle = '#2b211b'; ctx.beginPath(); ctx.moveTo(-107, -190); ctx.lineTo(-83, -190); ctx.lineTo(-89, -202); ctx.lineTo(-101, -202); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#ffe2b0'; ctx.beginPath(); ctx.ellipse(-95, -190, 9, 2, 0, 0, TAU); ctx.fill()
    // robots behind the counter
    for (const b of bots) drawBot(ctx, b, { t: S.t, glow: 'rgba(255,205,150,0.85)', rim: 'rgba(255,205,150,0.24)', rimSide: 1 })
    // counter
    const top = ctx.createLinearGradient(0, C, 0, C + 6); top.addColorStop(0, '#7a563b'); top.addColorStop(1, '#3d2a1d')
    ctx.fillStyle = top; ctx.fillRect(-X, C, 2 * X, 6)
    ctx.fillStyle = 'rgba(255,220,170,0.35)'; ctx.fillRect(-X, C, 2 * X, 0.8)
    ctx.fillStyle = '#150f0b'; ctx.fillRect(-X, C + 6, 2 * X, 200)
    grinder(ctx); machine(ctx)
    for (const g of S.grounds) { ctx.fillStyle = '#4b2d19'; ctx.fillRect(g.x - 0.6, g.y, 1.2, 2) }
    porta(ctx, S.pf)
    if (S.tamper) { const t = S.tamper; ctx.fillStyle = '#c9a36a'; rr(ctx, t.x - 3, t.y - 10, 6, 10, 2); ctx.fill(); ctx.fillStyle = '#b8bec0'; rr(ctx, t.x - 7.5, t.y, 15, 3, 1); ctx.fill() }
    if (S.cup && S.flow) {
      ctx.strokeStyle = '#5b3118'; ctx.lineWidth = 1.3
      for (const dx of [-2, 2]) { ctx.beginPath(); ctx.moveTo(GROUP + dx, -50); ctx.lineTo(GROUP + dx * 0.4 + Math.sin(S.t * 30 + dx) * 0.3, C - 13); ctx.stroke() }
    }
    if (S.cup) cup(ctx, S.cup)
    const P = pitcher(ctx, S.pitcher)
    if (S.milk && S.cup) { ctx.strokeStyle = '#f5f2ea'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(P.spout.x, P.spout.y); ctx.quadraticCurveTo(P.spout.x - 3, (P.spout.y + C - 12) / 2, S.cup.x + 1, C - 13); ctx.stroke() }
    // the latte robot's hand sits on the pitcher handle, drawn over it
    const lh = latte.hl, LP = PAL[latte.i]
    const ly = latte.y + lh.y, mg = ctx.createRadialGradient(latte.x + lh.x - 2, ly - 2, 1, latte.x + lh.x, ly, 7); mg.addColorStop(0, LP.hi); mg.addColorStop(1, LP.lo)
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(latte.x + lh.x, ly, 6, 0, TAU); ctx.fill()
    drawTags(ctx, S)
    ctx.restore()
  }
  S.bots = bots
  return S
})

/* ---------- 07 the sunday paper ---------- */
stage('cv-paper', () => {
  const C = -14
  const reader = bot(0, -205), solver = bot(1, -48), gamer = bot(2, 212)
  const bots = [reader, solver, gamer]
  bots.forEach((b) => (b.floor = -12))
  const XW = [['CAFE', 'AREA', 'FEAR', 'EARS'], ['OPEN', 'PALE', 'ELSE', 'NEED'], ['LATE', 'AREA', 'TEAR', 'EARS'], ['CARD', 'AREA', 'REAR', 'DART']]
  const WG = [['SLATE', 'CHARM', 'CREAM', 'CREMA'], ['CRANE', 'BOAST', 'TOAST'], ['STARE', 'PLANE', 'BAGEL'], ['AUDIO', 'POINT', 'PIANO']]
  const GX = -10, GY = -52, CELL = 9, TX = 134, TY = -67, TILE = 7, TG = 8.2
  const S = { ww: 640, hh: 262, floor: 0.8, t: 0, warm: 260, tags: [],
    rd: { flip: -1, next: 3, peekIn: 7, peekT: -1, pages: 0, share: false },
    xw: { i: 0, n: 0, k: 0, done: -1, secs: 0 },
    wg: { i: 0, row: 0, col: 0, k: 0, reveal: -1, done: -1 } }
  const tag = (x, y, text) => S.tags.push({ x, y, text, t: 0 })
  function score(g, a) {
    const res = [0, 0, 0, 0, 0], left = {}
    for (let i = 0; i < 5; i++) { if (g[i] === a[i]) res[i] = 2; else left[a[i]] = (left[a[i]] || 0) + 1 }
    for (let i = 0; i < 5; i++) if (res[i] !== 2 && left[g[i]] > 0) { res[i] = 1; left[g[i]]-- }
    return res
  }
  function startPeek(share) { const r = S.rd; if (r.peekT >= 0) { r.share = r.share || share; return } r.peekT = 0; r.share = share }

  S.update = (dt) => {
    S.t += dt
    for (const b of bots) { rest(b, S.t); tickBot(b, dt); b.base = 'idle' }
    // reader: hidden behind the paper, turning pages, sometimes peeking out
    const r = S.rd
    r.next -= dt
    if (r.flip >= 0) { r.flip += dt / 0.75; if (r.flip >= 1) { r.flip = -1; r.pages++ } }
    else if (r.next <= 0 && r.peekT < 0) { r.flip = 0; r.next = rnd(4, 6.5) }
    r.peekIn -= dt
    if (r.peekIn <= 0 && r.peekT < 0) startPeek(false)
    let up = 1
    if (r.peekT >= 0) {
      r.peekT += dt
      const p = r.peekT
      up = p < 0.5 ? 1 - ease(p / 0.5) : p < 2.8 ? 0 : ease((p - 2.8) / 0.5)
      reader.lx = 1; reader.ly = 0
      if (p > 0.5 && p < 2.8) {
        reader.base = r.share ? 'wow' : 'happy'
        solver.lx = -1; solver.ly = 0; gamer.lx = -1; gamer.ly = 0
        if (r.share) { solver.base = 'wow'; gamer.base = 'happy' }
      }
      if (p > 3.3) { r.peekT = -1; r.share = false; r.peekIn = rnd(9, 13) }
    }
    r.up = up
    const top = lerp(-31, -61, up)
    handAt(reader, -1, reader.x - 52, top + 15); handAt(reader, 1, reader.x + 52, top + 15)
    if (up > 0.5) reader.ly = 0.6

    // solver: the mini crossword
    const x = S.xw, grid = XW[x.i], total = 16
    if (x.done < 0) {
      x.k += dt; x.secs += dt
      const wait = x.n % 4 === 0 ? 1.1 : 0.42
      if (x.k > wait) { x.k = 0; x.n++; if (x.n >= total) { x.done = 0; feel(solver, 'happy', 2.4); solver.hop = 1; tag(GX + 18, GY - 16, `solved · 0:${String(Math.round(18 + x.secs * 2)).padStart(2, '0')}`) } }
      const n = Math.min(x.n, total - 1), cx = GX + (n % 4) * CELL + CELL / 2, cy = GY + Math.floor(n / 4) * CELL + CELL / 2
      const wob = x.k < 0.25 ? Math.sin(x.k * 60) * 1.2 : 0
      handAt(solver, 1, cx + 4 + wob, cy + 4)
      if (r.peekT < 0.5 || r.peekT > 2.8) { solver.lx = 1; solver.ly = 0.5 }
      solver.base = solver.base === 'idle' ? 'focus' : solver.base
    } else {
      x.done += dt
      if (x.done > 3) { x.done = -1; x.n = 0; x.k = 0; x.secs = 0; x.i = (x.i + 1) % XW.length }
    }

    // gamer: the five-letter game
    const w = S.wg, list = WG[w.i], ans = list[list.length - 1]
    if (w.done < 0) {
      w.k += dt
      if (w.col < 5) { if (w.k > 0.3) { w.k = 0; w.col++ } }
      else if (w.reveal < 0) { if (w.k > 0.4) { w.k = 0; w.reveal = 0 } }
      else {
        w.reveal += dt / 0.24
        if (w.reveal >= 5.9) {
          if (list[w.row] === ans) { w.done = 0; feel(gamer, 'happy', 2.6); gamer.hop = 1; tag(TX + 20, TY - 14, `got it in ${w.row + 1}`) }
          else { w.row++; w.col = 0; w.reveal = -1; w.k = 0; if (w.row === 2) feel(gamer, 'focus', 1.2) }
        }
      }
      const c = Math.min(w.col, 4)
      const tap = w.col < 5 && w.k < 0.12 ? 2 : 0
      handAt(gamer, -1, TX + c * TG + TILE / 2 + 3, TY + w.row * TG + TILE / 2 + 3 + tap)
      if (r.peekT < 0.5 || r.peekT > 2.8) { gamer.lx = -1; gamer.ly = 0.6 }
    } else {
      w.done += dt
      if (w.done > 3.2) { w.done = -1; w.row = 0; w.col = 0; w.reveal = -1; w.k = 0; w.i = (w.i + 1) % WG.length }
    }
    for (const b of bots) if (b.emoT <= 0) b.emo = b.base
    floatTags(S, dt)
  }
  S.click = () => { startPeek(true); S.rd.peekT = Math.min(S.rd.peekT, 0.5) }

  function page(ctx, x0, x1, top, seed, shade) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0)
    g.addColorStop(0, `rgb(${236 - shade},${230 - shade},${216 - shade})`); g.addColorStop(1, `rgb(${222 - shade},${215 - shade},${200 - shade})`)
    ctx.fillStyle = g; ctx.fillRect(Math.min(x0, x1), top, Math.abs(x1 - x0), C + 2 - top)
    const w = Math.abs(x1 - x0), L = Math.min(x0, x1)
    if (w < 6) return
    ctx.fillStyle = 'rgba(30,30,30,0.7)'; ctx.fillRect(L + 4, top + 4, w * (0.55 + (seed % 3) * 0.12), 2.6)
    ctx.fillStyle = 'rgba(30,30,30,0.28)'
    const cols = 3, cw = (w - 8) / cols
    for (let c = 0; c < cols; c++) {
      const photo = (seed + c) % 4 === 0
      for (let y = top + 10; y < C; y += 2.6) {
        if (photo && y < top + 24) { if (y === top + 10) { ctx.fillStyle = 'rgba(60,64,66,0.45)'; ctx.fillRect(L + 4 + c * cw, y, cw - 2, 13); ctx.fillStyle = 'rgba(30,30,30,0.28)' } continue }
        ctx.fillRect(L + 4 + c * cw, y, (cw - 2) * (0.75 + 0.25 * Math.abs(Math.sin(y * 3.1 + c + seed))), 0.8)
      }
    }
  }
  function paper(ctx) {
    const r = S.rd, cx = reader.x, half = 55, top = lerp(-31, -61, r.up) + Math.sin(S.t * 1.3) * 0.4
    page(ctx, cx - half, cx, top, r.pages * 2, 4)
    page(ctx, cx, cx + half, top, r.pages * 2 + 1, 0)
    if (r.flip >= 0) {
      const q = ease(r.flip), fx = cx + half * Math.cos(Math.PI * q), lift = Math.sin(Math.PI * q) * 3
      page(ctx, cx, fx, top - lift, q < 0.5 ? r.pages * 2 + 1 : r.pages * 2 + 2, q < 0.5 ? 10 : 22)
    }
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(cx - 0.5, top, 1, C - top)
  }
  function crossword(ctx) {
    const x = S.xw, grid = XW[x.i], fade = x.done > 2.4 ? 1 - (x.done - 2.4) / 0.6 : 1
    ctx.fillStyle = '#efe9dc'; rr(ctx, GX - 4, GY - 4, 4 * CELL + 8, 4 * CELL + 8 + 6, 2); ctx.fill()
    ctx.strokeStyle = 'rgba(30,30,30,0.55)'; ctx.lineWidth = 0.6
    for (let i = 0; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(GX + i * CELL, GY); ctx.lineTo(GX + i * CELL, GY + 4 * CELL); ctx.stroke(); ctx.beginPath(); ctx.moveTo(GX, GY + i * CELL); ctx.lineTo(GX + 4 * CELL, GY + i * CELL); ctx.stroke() }
    ctx.save(); ctx.globalAlpha = fade
    ctx.font = '600 7.5px "IBM Plex Sans", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#25292b'
    for (let n = 0; n < Math.min(x.n, 16); n++) ctx.fillText(grid[Math.floor(n / 4)][n % 4], GX + (n % 4) * CELL + CELL / 2, GY + Math.floor(n / 4) * CELL + CELL / 2 + 0.5)
    if (x.done < 0) { const n = x.n, c = n % 4, rw = Math.floor(n / 4); ctx.fillStyle = 'rgba(217,185,138,0.35)'; ctx.fillRect(GX + 0.4, GY + rw * CELL + 0.4, 4 * CELL - 0.8, CELL - 0.8); ctx.fillStyle = 'rgba(217,185,138,0.55)'; ctx.fillRect(GX + c * CELL + 0.4, GY + rw * CELL + 0.4, CELL - 0.8, CELL - 0.8) }
    ctx.restore()
    // pencil in the solver's hand
    const h = solver.hr, px = solver.x + h.x, py = solver.y + h.y
    ctx.strokeStyle = '#d9a640'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px - 4, py - 4); ctx.lineTo(px + 6, py - 13); ctx.stroke()
    ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px - 4, py - 4); ctx.lineTo(px - 5.5, py - 2.6); ctx.stroke()
  }
  function wordGame(ctx) {
    const w = S.wg, list = WG[w.i], ans = list[list.length - 1]
    const fade = w.done > 2.6 ? 1 - (w.done - 2.6) / 0.6 : 1
    ctx.fillStyle = '#101315'; rr(ctx, TX - 5, TY - 5, 5 * TG + 8.8, 6 * TG + 8.8, 4); ctx.fill()
    ctx.strokeStyle = '#2c3235'; ctx.lineWidth = 1; ctx.stroke()
    const COL = ['#454b4e', '#c7a540', '#5e9a5a']
    ctx.font = '600 5.6px "IBM Plex Sans", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    for (let rI = 0; rI < 6; rI++) for (let c = 0; c < 5; c++) {
      const x = TX + c * TG, y = TY + rI * TG
      let letter = '', state = -1, sy = 1
      if (rI < w.row || (rI === w.row && w.done >= 0)) { letter = list[rI][c]; state = score(list[rI], ans)[c] }
      else if (rI === w.row) {
        if (c < w.col) letter = list[rI][c]
        if (w.reveal >= 0) { const q = clamp(w.reveal - c, 0, 1); sy = Math.abs(Math.cos(Math.PI * q)); if (q >= 0.5) state = score(list[rI], ans)[c] }
      }
      ctx.save(); ctx.globalAlpha = fade; ctx.translate(x + TILE / 2, y + TILE / 2); ctx.scale(1, Math.max(0.06, sy))
      if (state >= 0) { ctx.fillStyle = COL[state]; rr(ctx, -TILE / 2, -TILE / 2, TILE, TILE, 1); ctx.fill() }
      else { ctx.strokeStyle = letter ? '#7d8589' : '#30363a'; ctx.lineWidth = 0.7; rr(ctx, -TILE / 2 + 0.35, -TILE / 2 + 0.35, TILE - 0.7, TILE - 0.7, 1); ctx.stroke() }
      if (letter) { ctx.fillStyle = '#f1f3f3'; ctx.fillText(letter, 0, 0.4) }
      ctx.restore()
    }
  }

  S.draw = (ctx, W, H, v) => {
    const wall = ctx.createLinearGradient(0, 0, 0, H); wall.addColorStop(0, '#141920'); wall.addColorStop(1, '#0a0c0f')
    ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H)
    ctx.save(); ctx.translate(v.cx, v.gy); ctx.scale(v.s, v.s)
    const X = W / v.s / 2 + 10
    // big morning window
    const sky = ctx.createLinearGradient(0, -240, 0, -96); sky.addColorStop(0, 'rgba(170,200,222,0.5)'); sky.addColorStop(1, 'rgba(246,224,190,0.55)')
    ctx.fillStyle = sky; rr(ctx, -150, -240, 300, 144, 3); ctx.fill()
    ctx.fillStyle = '#141920'; ctx.fillRect(-51, -240, 4, 144); ctx.fillRect(49, -240, 4, 144); ctx.fillRect(-150, -170, 300, 4)
    ctx.fillStyle = 'rgba(255,236,200,0.05)'
    ctx.beginPath(); ctx.moveTo(-150, -96); ctx.lineTo(150, -96); ctx.lineTo(250, C); ctx.lineTo(-60, C); ctx.closePath(); ctx.fill()
    // plant
    ctx.fillStyle = '#3b2a20'; rr(ctx, 262, -60, 30, 46, 4); ctx.fill()
    ctx.fillStyle = '#2f5a3a'
    for (let j = 0; j < 7; j++) { const a = -Math.PI / 2 + (j - 3) * 0.32 + Math.sin(S.t * 0.7 + j) * 0.03; ctx.save(); ctx.translate(277, -60); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(26, 0, 26, 6, 0, 0, TAU); ctx.fill(); ctx.restore() }
    // framed print
    ctx.strokeStyle = '#3a3229'; ctx.lineWidth = 3; ctx.strokeRect(-290, -215, 60, 76); ctx.fillStyle = '#1d232a'; ctx.fillRect(-288.5, -213.5, 57, 73)
    ctx.fillStyle = 'rgba(217,185,138,0.5)'; ctx.beginPath(); ctx.arc(-260, -180, 13, 0, TAU); ctx.fill()
    for (const b of bots) drawBot(ctx, b, { t: S.t, glow: 'rgba(225,238,255,0.85)', rim: 'rgba(255,240,215,0.22)', rimSide: 1 })
    paper(ctx)
    // the reader's mitts hold the paper's edges, in front of it
    for (const h of [reader.hl, reader.hr]) { const P = PAL[0]; const hy = reader.y + h.y, mg = ctx.createRadialGradient(reader.x + h.x - 2, hy - 2, 1, reader.x + h.x, hy, 7); mg.addColorStop(0, P.hi); mg.addColorStop(1, P.lo); ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(reader.x + h.x, hy, 6, 0, TAU); ctx.fill() }
    // table
    const top = ctx.createLinearGradient(0, C, 0, C + 6); top.addColorStop(0, '#8c6a4c'); top.addColorStop(1, '#4a3626')
    ctx.fillStyle = top; ctx.fillRect(-X, C, 2 * X, 6)
    ctx.fillStyle = 'rgba(255,236,200,0.35)'; ctx.fillRect(-X, C, 2 * X, 0.8)
    ctx.fillStyle = '#1a130e'; ctx.fillRect(-X, C + 6, 2 * X, 200)
    crossword(ctx); wordGame(ctx)
    mug(ctx, -128, C, S.t); mug(ctx, 62, C, S.t + 1.3, '#c9d3d6')
    // croissant on a plate
    ctx.fillStyle = '#e4e0d6'; ctx.beginPath(); ctx.ellipse(96, C, 15, 2.6, 0, 0, TAU); ctx.fill()
    ctx.fillStyle = '#d29a4e'; ctx.beginPath(); ctx.arc(96, C - 1, 9, Math.PI, 0); ctx.fill()
    ctx.strokeStyle = 'rgba(120,70,20,0.6)'; ctx.lineWidth = 0.8
    for (const dx of [-4, 0, 4]) { ctx.beginPath(); ctx.moveTo(96 + dx, C - 1); ctx.lineTo(96 + dx * 1.3, C - 9 + Math.abs(dx) * 0.5); ctx.stroke() }
    drawTags(ctx, S)
    ctx.restore()
  }
  S.bots = bots
  return S
})

/* ---------- 08 night market ---------- */
stage('cv-market', () => {
  const GAP = 180, OFF = [-82, -32, 18], PLATE = 56
  const DISH = [
    { n: 'noodles', c: '#ff9a5c' }, { n: 'tacos', c: '#ffcc57' }, { n: 'dumplings', c: '#f3ead6' }, { n: 'skewers', c: '#ff7a5c' },
    { n: 'boba', c: '#c4a2ff' }, { n: 'bao', c: '#ffe9d0' }, { n: 'gelato', c: '#ff9cc2' }, { n: 'pizza', c: '#ff8a4c' },
  ]
  const AWN = ['#b8473a', '#2f6f73', '#c08a2e', '#6a4c93', '#3e7d4f', '#a8506e']
  const stalls = []
  const stall = (i) => {
    while (stalls.length <= i) {
      const j = stalls.length
      stalls.push({ dish: DISH[(j * 5 + 2) % DISH.length], awn: AWN[(j * 7 + 1) % AWN.length], score: 3 + Math.floor(Math.random() * 3), rated: 0, glow: 0.35, flick: rnd(0, TAU), listed: false })
    }
    return stalls[i]
  }
  const bots = OFF.map((o, i) => bot(i, o))
  const S = { ww: 640, hh: 320, floor: 0.82, t: 0, warm: 520, gx: 0, cam: 0, at: 0, target: 1, queue: null, st: 'walk', k: 0, wp: 0, list: [], puffs: [], plate: null, tags: [] }
  const go = (st) => { S.st = st; S.k = 0 }
  const hash = (j) => { const s = Math.sin(j * 127.1 + 31.7) * 43758.5453; return s - Math.floor(s) }
  const SKY = Array.from({ length: 60 }, () => ({ u: Math.random(), v: Math.random() * 0.45, m: Math.random() }))

  S.update = (dt) => {
    S.t += dt; S.k += dt
    const k = S.k, tx = S.target * GAP, st = stall(S.target)
    stall(S.target + 4)
    for (const s of stalls) s.glow = lerp(s.glow, s === st && S.st !== 'walk' ? 1 : 0.4, 1 - Math.exp(-dt * 3))
    let walking = false
    switch (S.st) {
      case 'walk': {
        const d = tx - S.gx
        S.gx += Math.sign(d) * Math.min(Math.abs(d), 60 * dt)
        walking = Math.abs(d) > 0.5
        if (!walking) { S.at = S.target; go('order') }
        break
      }
      case 'order': if (k > 1.1) go('cook'); break
      case 'cook':
        if (Math.random() < dt * 7) S.puffs.push({ x: tx - 20 + rnd(-6, 6), y: -66, t: 0 })
        if (k > 1.9) { S.plate = { x: tx + PLATE, y: -44, n: st.dish.n, left: 1 }; bots.forEach((b) => (b.bit = false)); go('eat') }
        break
      case 'eat': if (k > 3.5) { go('rate'); if (!st.listed) { st.listed = true; S.list.push({ n: st.dish.n, s: st.score }) } } break
      case 'rate': {
        st.rated = Math.min(st.score, Math.floor(k / 0.22) + 1)
        if (k > st.score * 0.22 + 1.1) {
          S.plate = null
          S.target = S.queue !== null ? S.queue : S.at + 1; S.queue = null
          if (S.target === S.at) S.target++
          go('walk')
        }
        break
      }
    }
    if (walking) S.wp += dt * 8
    bots.forEach((b, i) => {
      rest(b, S.t); b.x = S.gx + OFF[i]; tickBot(b, dt)
      if (walking) {
        const ph = S.wp + i * 1.3, s = Math.sin(ph)
        b.lifts = [Math.max(0, s) * 5, Math.max(0, -s) * 5]; b.dy = -Math.abs(s) * 1.6
        b.hl = { x: -30, y: -18 + s * 3 }; b.hr = { x: 30, y: -18 - s * 3 }
        b.lx = Math.sign(tx - S.gx) * 0.8; b.ly = -0.1
      } else { b.lx = clamp((tx - b.x) / 70, -1, 1); b.ly = S.st === 'rate' ? -1 : -0.4 }
      if (S.st === 'order' && i === 1) { b.hr = { x: 26 + Math.sin(S.t * 13) * 4, y: -64 }; b.emo = b.emoT > 0 ? b.emo : 'happy' }
      if (S.st === 'eat' && S.plate) {
        const q = (k - i * 1.1) / 1.1
        if (q > 0 && q < 1) {
          const plate = { x: S.plate.x + (i - 1) * 6, y: -46 }, mouth = { x: b.x + 4, y: -30 }
          const side = b.x < plate.x ? 1 : -1, sh = { x: b.x + side * 30, y: -18 }
          const p = q < 0.35 ? { x: lerp(sh.x, plate.x, ease(q / 0.35)), y: lerp(sh.y, plate.y, ease(q / 0.35)) }
            : q < 0.6 ? { x: lerp(plate.x, mouth.x, ease((q - 0.35) / 0.25)), y: lerp(plate.y, mouth.y, ease((q - 0.35) / 0.25)) }
              : { x: lerp(mouth.x, sh.x, ease((q - 0.6) / 0.4)), y: lerp(mouth.y, sh.y, ease((q - 0.6) / 0.4)) }
          handAt(b, side, p.x, p.y)
          b.lx = q < 0.35 ? clamp((plate.x - b.x) / 40, -1, 1) : 0; b.ly = q < 0.35 ? 0.6 : 0
          if (q > 0.35 && !b.bit) S.plate.left -= 0.22
          if (q > 0.6 && !b.bit) {
            b.bit = true
            const r = st.score + rnd(-0.8, 0.8)
            if (r >= 4.5) { feel(b, 'happy', 2.6); b.hop = 1 } else if (r >= 3.5) { feel(b, 'happy', 2) } else { feel(b, 'focus', 2) }
          }
        }
      }
      if (b.emoT <= 0 && !(S.st === 'order' && i === 1)) b.emo = 'idle'
    })
    for (const p of S.puffs) { p.t += dt; p.y -= 14 * dt; p.x += Math.sin(p.t * 3) * 4 * dt }
    S.puffs = S.puffs.filter((p) => p.t < 1.6)
    S.cam = lerp(S.cam, S.gx, 1 - Math.exp(-dt * 2.2))
    floatTags(S, dt)
  }
  S.hot = (p) => p.y < 4 && p.y > -175
  S.click = (p) => {
    const i = Math.max(0, Math.round((p.x + S.cam) / GAP))
    if (i === S.at && S.st !== 'walk') return
    stall(i)
    if (S.st === 'walk') S.target = i; else S.queue = i
    S.tags.push({ x: i * GAP, y: -178, text: 'next: ' + stall(i).dish.n, t: 0 })
    bots.forEach((b) => feel(b, 'wow', 0.6))
  }

  function star(ctx, x, y, r) {
    ctx.beginPath()
    for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, rr2 = j % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2) }
    ctx.closePath(); ctx.fill()
  }
  function dish(ctx, n, x, y, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s)
    switch (n) {
      case 'noodles':
        ctx.strokeStyle = '#8a5a3a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(1, -9); ctx.lineTo(13, -21); ctx.moveTo(4, -9); ctx.lineTo(15, -19); ctx.stroke()
        ctx.strokeStyle = '#f0c96a'; ctx.lineWidth = 1
        for (let j = 0; j < 3; j++) { ctx.beginPath(); for (let q = -8; q <= 8; q += 2) ctx.lineTo(q, -8.5 - j * 1.4 + Math.sin(q + j) * 0.7); ctx.stroke() }
        ctx.fillStyle = '#e2ddd2'; ctx.beginPath(); ctx.moveTo(-11, -8); ctx.quadraticCurveTo(0, 7, 11, -8); ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#b8473a'; ctx.fillRect(-9, -6, 18, 1)
        break
      case 'tacos':
        for (const dx of [-6, 6]) {
          ctx.fillStyle = '#5e9a4a'; ctx.beginPath(); ctx.arc(dx, -1, 6.4, Math.PI * 1.05, Math.PI * 1.95); ctx.fill()
          ctx.fillStyle = '#e8b23a'; ctx.beginPath(); ctx.arc(dx, 0, 7, Math.PI, 0); ctx.lineTo(dx + 5, 0); ctx.arc(dx, 0, 5, 0, Math.PI, true); ctx.closePath(); ctx.fill()
          ctx.fillStyle = '#d0453a'; ctx.beginPath(); ctx.arc(dx - 2, -5, 1, 0, TAU); ctx.arc(dx + 2, -5.5, 1, 0, TAU); ctx.fill()
        }
        break
      case 'dumplings':
        ctx.fillStyle = '#b8925a'; rr(ctx, -12, -6, 24, 6, 2); ctx.fill()
        ctx.strokeStyle = 'rgba(80,50,20,0.5)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-12, -3); ctx.lineTo(12, -3); ctx.stroke()
        ctx.fillStyle = '#f3eee2'; for (const dx of [-7, 0, 7]) { ctx.beginPath(); ctx.ellipse(dx, -8, 4.2, 3.2, 0, 0, TAU); ctx.fill() }
        ctx.strokeStyle = 'rgba(150,130,100,0.6)'; for (const dx of [-7, 0, 7]) { ctx.beginPath(); ctx.moveTo(dx - 1.5, -10.5); ctx.lineTo(dx, -9); ctx.lineTo(dx + 1.5, -10.5); ctx.stroke() }
        break
      case 'skewers':
        for (const dy of [0, -5]) {
          ctx.strokeStyle = '#c9a46a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-12, dy - 1); ctx.lineTo(12, dy - 9); ctx.stroke()
          for (let j = 0; j < 4; j++) { ctx.fillStyle = j % 2 ? '#6c8f3a' : '#a8452f'; ctx.save(); ctx.translate(-6 + j * 4.2, dy - 3 - j * 1.4); ctx.rotate(-0.32); rr(ctx, -2, -2, 4, 4, 1); ctx.fill(); ctx.restore() }
        }
        break
      case 'boba':
        ctx.strokeStyle = '#ff7aa8'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(1, -16); ctx.lineTo(4, -24); ctx.stroke()
        ctx.fillStyle = 'rgba(214,190,240,0.9)'; ctx.beginPath(); ctx.moveTo(-6, -17); ctx.lineTo(6, -17); ctx.lineTo(4.5, 0); ctx.lineTo(-4.5, 0); ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#2b1a18'; for (let j = 0; j < 7; j++) { ctx.beginPath(); ctx.arc(-3.2 + (j % 4) * 2.1, -1.8 - Math.floor(j / 4) * 1.8, 0.95, 0, TAU); ctx.fill() }
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(-6, -17.6, 12, 1.2)
        break
      case 'bao':
        for (const dx of [-6, 6]) {
          ctx.fillStyle = '#f5efe4'; ctx.beginPath(); ctx.ellipse(dx, -4, 6, 4.5, 0, Math.PI, 0); ctx.fill()
          ctx.fillStyle = '#b5543e'; ctx.fillRect(dx - 5.5, -4, 11, 1.6)
          ctx.fillStyle = '#efe8db'; ctx.beginPath(); ctx.ellipse(dx, -2.4, 6, 2.2, 0, 0, Math.PI); ctx.fill()
        }
        break
      case 'gelato':
        ctx.fillStyle = '#d39b55'; ctx.beginPath(); ctx.moveTo(-5, -10); ctx.lineTo(5, -10); ctx.lineTo(0, 1); ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#9fe0c4'; ctx.beginPath(); ctx.arc(0, -12, 5, 0, TAU); ctx.fill()
        ctx.fillStyle = '#ff9cc2'; ctx.beginPath(); ctx.arc(0, -18, 4.6, 0, TAU); ctx.fill()
        break
      case 'pizza':
        ctx.fillStyle = '#e9c46a'; ctx.beginPath(); ctx.moveTo(-10, -9); ctx.lineTo(10, -9); ctx.lineTo(0, 1); ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#b9783a'; rr(ctx, -11, -11, 22, 3, 1.5); ctx.fill()
        ctx.fillStyle = '#c0392b'; for (const [dx, dy] of [[-4, -6], [3, -6.5], [0, -2.5]]) { ctx.beginPath(); ctx.arc(dx, dy, 1.6, 0, TAU); ctx.fill() }
        break
    }
    ctx.restore()
  }
  function drawStall(ctx, s, x) {
    const w = 132, L = x - w / 2, flick = 0.88 + 0.12 * Math.sin(S.t * 9 + s.flick) * Math.sin(S.t * 2.3 + s.flick)
    ctx.fillStyle = '#19141a'; ctx.fillRect(L + 2, -124, 5, 124); ctx.fillRect(L + w - 7, -124, 5, 124)
    ctx.fillStyle = '#2a1b17'; ctx.fillRect(L + 7, -112, w - 14, 72)
    const ig = ctx.createRadialGradient(x + 18, -96, 2, x + 18, -96, 80); ig.addColorStop(0, `rgba(255,180,110,${0.55 * s.glow})`); ig.addColorStop(1, 'rgba(255,170,100,0)')
    ctx.fillStyle = ig; ctx.fillRect(L + 7, -112, w - 14, 72)
    ctx.strokeStyle = '#120d10'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 18, -112); ctx.lineTo(x + 18, -102); ctx.stroke()
    ctx.fillStyle = `rgba(255,220,160,${0.5 + 0.5 * s.glow})`; ctx.beginPath(); ctx.arc(x + 18, -99, 3, 0, TAU); ctx.fill()
    ctx.fillStyle = '#121012'; rr(ctx, x - 32, -62, 24, 18, 3); ctx.fill(); ctx.fillRect(x - 34, -64, 28, 3)
    ctx.fillStyle = 'rgba(255,255,255,0.12)'
    for (let j = 0; j < 2; j++) { const q = (S.t * 0.5 + j * 0.5) % 1; ctx.globalAlpha = (1 - q) * 0.5; ctx.beginPath(); ctx.arc(x - 20 + Math.sin(S.t * 2 + j) * 3, -68 - q * 22, 3 + q * 4, 0, TAU); ctx.fill() }
    ctx.globalAlpha = 1
    ctx.fillStyle = '#6a4630'; rr(ctx, L - 4, -44, w + 8, 5, 1.5); ctx.fill()
    ctx.fillStyle = 'rgba(255,210,160,0.35)'; ctx.fillRect(L - 4, -44, w + 8, 0.8)
    ctx.fillStyle = s.awn; ctx.fillRect(L, -39, w, 39)
    ctx.fillStyle = 'rgba(0,0,0,0.58)'; ctx.fillRect(L, -39, w, 39)
    ctx.save(); ctx.globalAlpha = 0.85; dish(ctx, s.dish.n, x, -10, 1.15); ctx.restore()
    for (let j = 0; j < 11; j++) {
      const sx = L - 6 + j * 13
      ctx.fillStyle = j % 2 ? '#e9dfcf' : s.awn
      ctx.beginPath(); ctx.moveTo(sx, -128); ctx.lineTo(sx + 13, -128); ctx.lineTo(sx + 13, -114); ctx.arc(sx + 6.5, -114, 6.5, 0, Math.PI); ctx.closePath(); ctx.fill()
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(L - 6, -128, w + 12, 4)
    ctx.fillStyle = '#100c12'; rr(ctx, L - 8, -134, w + 16, 7, 2); ctx.fill()
    ctx.fillStyle = '#100c12'; rr(ctx, x - 50, -170, 100, 34, 4); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1; ctx.stroke()
    ctx.save()
    ctx.font = 'italic 600 17px "Cormorant Garamond", Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.shadowColor = s.dish.c; ctx.shadowBlur = 10 * s.glow * flick; ctx.fillStyle = s.dish.c; ctx.globalAlpha = 0.55 + 0.45 * s.glow * flick
    ctx.fillText(s.dish.n, x, -158)
    ctx.restore()
    for (let j = 0; j < 5; j++) {
      const lit = j < s.rated
      ctx.save(); if (lit) { ctx.shadowColor = 'rgba(255,210,122,0.9)'; ctx.shadowBlur = 6 }
      ctx.fillStyle = lit ? '#ffd27a' : 'rgba(255,255,255,0.12)'; star(ctx, x - 18 + j * 9, -144, 3.2); ctx.restore()
    }
  }

  S.draw = (ctx, W, H, v) => {
    const sky = ctx.createLinearGradient(0, 0, 0, v.gy); sky.addColorStop(0, '#060814'); sky.addColorStop(0.6, '#140f26'); sky.addColorStop(1, '#2a1626')
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H)
    for (const s of SKY) { ctx.fillStyle = `rgba(255,255,255,${0.15 + s.m * 0.4 * (0.6 + 0.4 * Math.sin(S.t + s.u * 40))})`; ctx.fillRect(s.u * W, s.v * H, 1.2, 1.2) }
    ctx.save(); ctx.translate(v.cx, v.gy); ctx.scale(v.s, v.s)
    const X = W / v.s / 2 + 30
    // far skyline
    ctx.save(); ctx.translate(-S.cam * 0.3, 0)
    const c0 = S.cam * 0.3
    for (let j = Math.floor((c0 - X) / 38) - 1; j <= Math.ceil((c0 + X) / 38) + 1; j++) {
      const h = 70 + hash(j) * 120, bx = j * 38
      ctx.fillStyle = '#0f0c1a'; ctx.fillRect(bx, -30 - h, 36, h + 30)
      ctx.fillStyle = 'rgba(255,200,130,0.35)'
      for (let wy = 0; wy < 8; wy++) for (let wx = 0; wx < 3; wx++) if (hash(j * 31 + wy * 7 + wx) > 0.8 && wy * 12 < h - 16) ctx.fillRect(bx + 6 + wx * 10, -h - 20 + wy * 12, 3, 4)
    }
    ctx.restore()
    ctx.save(); ctx.translate(-S.cam, 0)
    const from = Math.max(0, Math.floor((S.cam - X) / GAP) - 1), to = Math.ceil((S.cam + X) / GAP) + 1
    // wet street and sign reflections
    ctx.fillStyle = '#0b0910'; ctx.fillRect(S.cam - X, 0, 2 * X, 300)
    for (let i = from; i <= to; i++) {
      const s = stall(i), x = i * GAP
      const g = ctx.createLinearGradient(0, 0, 0, 70); g.addColorStop(0, s.dish.c); g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.save(); ctx.globalAlpha = 0.14 * s.glow; ctx.fillStyle = g; ctx.fillRect(x - 40, 0, 80, 70); ctx.restore()
    }
    ctx.fillStyle = 'rgba(255,200,160,0.22)'; ctx.fillRect(S.cam - X, 0, 2 * X, 0.8)
    // string lights between poles
    for (let i = from - 1; i <= to; i++) {
      const a = i * GAP + GAP / 2, b = a + GAP
      ctx.fillStyle = '#14101a'; ctx.fillRect(a - 1.5, -196, 3, 196)
      ctx.strokeStyle = 'rgba(30,24,30,1)'; ctx.lineWidth = 0.8; ctx.beginPath()
      for (let q = 0; q <= 1.0001; q += 0.1) { const xx = lerp(a, b, q), yy = -192 + Math.sin(q * Math.PI) * 20; q ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy) }
      ctx.stroke()
      for (let q = 0.08; q < 1; q += 0.12) {
        const xx = lerp(a, b, q), yy = -190 + Math.sin(q * Math.PI) * 20, tw = 0.75 + 0.25 * Math.sin(S.t * 2 + xx)
        ctx.save(); ctx.shadowColor = 'rgba(255,200,120,0.9)'; ctx.shadowBlur = 8; ctx.fillStyle = `rgba(255,214,150,${tw})`; ctx.beginPath(); ctx.arc(xx, yy, 1.8, 0, TAU); ctx.fill(); ctx.restore()
      }
    }
    for (let i = from; i <= to; i++) drawStall(ctx, stall(i), i * GAP)
    for (const p of S.puffs) { ctx.fillStyle = `rgba(255,255,255,${0.16 * (1 - p.t / 1.6)})`; ctx.beginPath(); ctx.arc(p.x, p.y, 3 + p.t * 5, 0, TAU); ctx.fill() }
    if (S.plate) { ctx.fillStyle = '#e4e0d6'; ctx.beginPath(); ctx.ellipse(S.plate.x, S.plate.y, 15, 2.4, 0, 0, TAU); ctx.fill(); ctx.save(); ctx.globalAlpha = clamp(S.plate.left, 0.25, 1); dish(ctx, S.plate.n, S.plate.x, S.plate.y - 1, 0.9 + 0.1 * S.plate.left); ctx.restore() }
    const near = stall(Math.max(0, Math.round(S.gx / GAP)))
    for (const b of bots) { drawShadow(ctx, b, 0); drawBot(ctx, b, { t: S.t, glow: 'rgba(255,205,160,0.9)', rim: hexA(near.dish.c, 0.2 + 0.2 * near.glow), rimSide: -1 }) }
    drawTags(ctx, S)
    ctx.restore(); ctx.restore()
    // tonight's list, in screen space
    const items = S.list.slice(-4), px = 14, py = H - 16 - items.length * 15 - 12
    ctx.save(); ctx.font = '500 10px "IBM Plex Mono", ui-monospace, monospace'; ctx.textBaseline = 'top'; ctx.textAlign = 'left'
    ctx.fillStyle = 'rgba(8,6,12,0.6)'; rr(ctx, px - 8, py - 7, 166, 22 + items.length * 15, 6); ctx.fill()
    ctx.fillStyle = 'rgba(230,234,234,0.5)'; ctx.fillText(`TRIED TONIGHT · ${S.list.length}`, px, py)
    items.forEach((it, j) => {
      ctx.fillStyle = 'rgba(230,234,234,0.85)'; ctx.fillText(it.n, px, py + 17 + j * 15)
      ctx.fillStyle = '#ffd27a'; ctx.fillText('★'.repeat(it.s) + '☆'.repeat(5 - it.s), px + 82, py + 17 + j * 15)
    })
    ctx.restore()
  }
  S.bots = bots
  return S
})
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})` }



export { feel, rnd, bot, drawBot }
