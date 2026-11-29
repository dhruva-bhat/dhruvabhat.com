// New-tab page: runs one robot scene full-window, picked by the time of day unless you pin one, with a
// today list and a calendar card in the corners. Everything is stored locally in this browser.
import { FACTORIES, feel, rnd } from './scenes.js'
import { botAt, drawPersona, persona, poke } from './persona.js'

const SCENES = [
  { id: 'cv-espresso', name: 'dialing in', skin: 'chalk', from: 6, to: 10 },
  { id: 'cv-paper', name: 'the sunday paper', skin: 'paper', from: 10, to: 14 },
  { id: 'cv-garden', name: 'the garden', skin: 'garden', from: 14, to: 16 },
  { id: 'cv-planes', name: 'paper planes', skin: 'glass', from: 16, to: 18 },
  { id: 'cv-market', name: 'night market', skin: 'neon', from: 18, to: 21 },
  { id: 'cv-lanterns', name: 'lanterns', skin: 'dusk', from: 21, to: 23 },
  { id: 'cv-stars', name: 'stargazers', skin: 'night', from: 23, to: 6 },
]
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches
const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v) } catch { return fallback } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage unavailable: keep it in memory */ } },
}
const inHours = (s, h) => (s.from < s.to ? h >= s.from && h < s.to : h >= s.from || h < s.to)
const byClock = () => SCENES.find((s) => inHours(s, new Date().getHours())) || SCENES[0]

/* ---------- the scene canvas ---------- */
const canvas = document.getElementById('agents')
const ctx = canvas.getContext('2d')
let W = 0, H = 0, dpr = 1, current = null, S = null, fade = 1
let pinned = store.get('agents-scene', null)

function view() {
  const gy = H * Math.max(0.8, S.floor)
  const s = Math.min(1.7, Math.max(0.7, Math.min(W / (S.ww * 1.05), gy / (S.hh * S.floor))))
  return { s, cx: W / 2, gy }
}
function resize() {
  dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr)
}
function show(scene) {
  if (current && current.id === scene.id) return
  current = scene
  S = FACTORIES[scene.id]()
  if (scene.id === 'cv-garden') { S.clock = () => { const d = new Date(); return (d.getHours() + d.getMinutes() / 60) / 24 }; S.d = S.clock() }
  // warm up off-screen so the scene opens mid-loop
  S.W = 1600; S.H = 900; S.v = { s: 1, cx: 800, gy: 900 * S.floor }
  for (let i = 0; i < (S.warm || 240); i++) S.update(1 / 30)
  fade = REDUCE ? 1 : 0
  document.body.dataset.skin = scene.skin
  canvas.setAttribute('aria-label', `The three robots: ${scene.name}`)
  renderSwitcher()
}
const toWorld = (e) => { const v = view(); return { x: (e.clientX - v.cx) / v.s, y: (e.clientY - v.gy) / v.s, sx: e.clientX / W, sy: e.clientY / H } }
canvas.addEventListener('pointermove', (e) => {
  if (!S) return
  S.mouse = toWorld(e)
  canvas.style.cursor = botAt(S, S.mouse) || S.hot?.(S.mouse) ? 'pointer' : 'default'
})
canvas.addEventListener('pointerleave', () => { if (S) S.mouse = null })
canvas.addEventListener('click', (e) => {
  if (!S) return
  const p = toWorld(e), b = botAt(S, p)
  if (b) poke(S, b) // poking a robot gets a reaction instead of the scene's click
  else if (S.click) S.click(p)
})
// ← and → step through the scenes, unless you're typing a task
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return
  if (e.key === 'ArrowLeft') step(-1)
  if (e.key === 'ArrowRight') step(1)
})
addEventListener('resize', resize)

let last = performance.now()
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.05, (now - last) / 1000); last = now
  if (!S || !W) return
  if (!REDUCE || fade < 1) { S.update(REDUCE ? 1 / 30 : dt); persona(S, REDUCE ? 1 / 30 : dt) }
  fade = Math.min(1, fade + dt * 1.6)
  const v = view(); S.v = v; S.W = W; S.H = H
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H)
  ctx.globalAlpha = 1
  S.draw(ctx, W, H, v)
  drawPersona(ctx, S)
  if (fade < 1) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = `rgba(0,0,0,${1 - fade})`; ctx.fillRect(0, 0, W, H) }
}

/* ---------- scene switcher: auto by the clock, or pinned ---------- */
const switcher = document.getElementById('switcher')
function renderSwitcher() {
  if (!current) return
  switcher.querySelector('.name').textContent = current.name
  const auto = switcher.querySelector('.auto')
  auto.setAttribute('aria-pressed', String(!pinned))
  auto.title = pinned ? 'Follow the time of day' : 'Following the time of day'
}
function step(dir) {
  const i = SCENES.findIndex((s) => s.id === current.id)
  const next = SCENES[(i + dir + SCENES.length) % SCENES.length]
  pinned = next.id; store.set('agents-scene', pinned); show(next)
}
switcher.querySelector('.prev').addEventListener('click', () => step(-1))
switcher.querySelector('.next').addEventListener('click', () => step(1))
switcher.querySelector('.auto').addEventListener('click', () => { pinned = null; store.set('agents-scene', null); show(byClock()); renderSwitcher() })

/* ---------- today list ---------- */
const DEFAULT_TODOS = []
let todos = store.get('agents-todos', DEFAULT_TODOS)
if (!Array.isArray(todos)) todos = []
const todoEl = document.getElementById('todo')
const saveTodos = () => store.set('agents-todos', todos)
function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n }
function renderTodo() {
  const done = todos.filter((t) => t.done).length
  todoEl.querySelector('header em').textContent = todos.length ? `${done}/${todos.length}` : ''
  const ul = todoEl.querySelector('ul'); ul.replaceChildren()
  const ordered = [...todos.filter((t) => !t.done), ...todos.filter((t) => t.done)]
  for (const t of ordered.slice(0, 8)) {
    const li = el('li', t.done ? 'done' : '')
    const ck = el('button', 'ck'); ck.dataset.id = t.id; ck.setAttribute('aria-label', `${t.done ? 'Undo' : 'Done'}: ${t.t}`)
    const span = el('span', '', t.t); span.title = t.t
    const rm = el('button', 'rm', '×'); rm.dataset.rm = t.id; rm.setAttribute('aria-label', `Remove ${t.t}`)
    li.append(ck, span, rm); ul.append(li)
  }
  if (ordered.length > 8) ul.append(el('li', 'more', `+${ordered.length - 8} more`))
  if (!todos.length) ul.append(el('li', 'more', 'nothing yet'))
}
// ticking a task off sets off the scene's own small celebration
function celebrate() {
  if (!S) return
  const extra = {
    'cv-stars': () => S.click({ sx: rnd(0.15, 0.85), sy: rnd(0.08, 0.4), x: 0, y: 0 }),
    'cv-lanterns': () => S.click({ x: 0, y: 0 }),
    'cv-garden': () => S.click({ x: rnd(-40, 40), y: -80, sx: 0.5, sy: 0.5 }),
    'cv-planes': () => S.click({ x: rnd(120, 280), y: rnd(-170, -70) }),
    'cv-paper': () => S.click(),
  }[current.id]
  if (extra) extra()
  for (const b of S.bots || []) { feel(b, 'happy', 2.2); b.hop = 1 }
}
todoEl.addEventListener('click', (e) => {
  if (e.target.closest('header')) { todoEl.classList.toggle('open'); return }
  const ck = e.target.closest('[data-id]'), rm = e.target.closest('[data-rm]')
  if (rm) { todos = todos.filter((t) => t.id !== rm.dataset.rm); saveTodos(); renderTodo(); return }
  if (!ck) return
  const t = todos.find((x) => x.id === ck.dataset.id); if (!t) return
  t.done = !t.done; saveTodos(); renderTodo()
  if (t.done) celebrate()
})
todoEl.querySelector('form').addEventListener('submit', (e) => {
  e.preventDefault()
  const input = todoEl.querySelector('input'), v = input.value.trim(); if (!v) return
  todos.push({ id: String(Date.now()), t: v, done: false }); saveTodos(); renderTodo(); input.value = ''
})
// another open tab changed the list
addEventListener('storage', (e) => { if (e.key === 'agents-todos') { todos = store.get('agents-todos', []); renderTodo() } })

/* ---------- calendar card: the time, the date and the week ahead ---------- */
const calEl = document.getElementById('cal')
function renderCal() {
  const now = new Date(), L = 'SMTWTFS'
  const h = now.getHours(), m = now.getMinutes()
  calEl.querySelector('.time').textContent = `${h % 12 || 12}:${String(m).padStart(2, '0')}`
  calEl.querySelector('.ampm').textContent = h < 12 ? 'am' : 'pm'
  calEl.querySelector('.date').textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).toLowerCase()
  const strip = calEl.querySelector('.cal-strip'); strip.replaceChildren()
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
    const cell = el('span', i ? 'd' : 'd today'); cell.append(el('i', '', L[d.getDay()]), String(d.getDate()))
    strip.append(cell)
  }
}

/* ---------- start ---------- */
resize()
show(pinned ? SCENES.find((s) => s.id === pinned) || byClock() : byClock())
renderTodo(); renderCal()
requestAnimationFrame(frame)
setInterval(() => { renderCal(); if (!pinned) show(byClock()) }, 30000)
