// New-tab page: runs one robot scene full-window, picked by the time of day unless you pin one, with a
// today list and a calendar card in the corners. Everything is stored locally in this browser.
import { FACTORIES, feel, rnd } from './scenes.js'
import { botAt, drawPersona, persona, poke } from './persona.js'
import { eventsFromICS } from './ics.js'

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
// ← and → step through the scenes, unless you're typing a task or an event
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

/* ---------- connections: Todoist and calendar links ---------- */
// Todoist uses your personal API token; calendars use each calendar's private iCal link (Google Calendar's
// "secret address in iCal format", which also covers what Notion Calendar shows). Both stay in this browser.
let conn = store.get('agents-connections', { todoist: '', calendars: [] })
if (!conn || typeof conn !== 'object') conn = { todoist: '', calendars: [] }
if (!Array.isArray(conn.calendars)) conn.calendars = []
const saveConn = () => store.set('agents-connections', conn)
const stripMd = (s) => String(s).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').trim()
/** Fetches through Dia's native bridge when present (calendar feeds don't allow browser requests), else fetch(). */
async function hostFetch(url, { method = 'GET', headers = {}, body = null } = {}) {
  const bridge = window.webkit?.messageHandlers?.agentsFetch
  if (bridge) { const r = await bridge.postMessage({ url, method, headers, body }); return { status: r.status, text: r.body || '' } }
  const r = await fetch(url, { method, headers, body: body ?? undefined, cache: 'no-store' })
  return { status: r.status, text: await r.text() }
}

/* ---------- Todoist ---------- */
const TODOIST = 'https://api.todoist.com/api/v1'
// tasks: null until loaded; done: ticked off this session, kept on screen struck through
const TD = { tasks: null, done: new Map(), note: '', loadedAt: 0 }
async function todoist(path, { method = 'GET', body } = {}) {
  const headers = { Authorization: `Bearer ${conn.todoist}` }
  if (body) headers['Content-Type'] = 'application/json'
  const r = await hostFetch(TODOIST + path, { method, headers, body: body ? JSON.stringify(body) : null })
  if (r.status === 401 || r.status === 403) throw Object.assign(new Error('auth'), { code: 'auth' })
  if (r.status >= 400) throw Object.assign(new Error('http ' + r.status), { code: 'http' })
  return r.text ? JSON.parse(r.text) : null
}
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const TODOIST_CACHE = 'agents-todoist-cache'
async function loadTodoist(force = false) {
  if (!conn.todoist) { TD.tasks = null; TD.note = ''; renderTodo(); return }
  // another tab loaded it in the last minute: use that
  const cached = store.get(TODOIST_CACHE, null)
  if (!force && cached && cached.token === conn.todoist.slice(-6) && Date.now() - cached.at < 60 * 1000) {
    TD.tasks = cached.tasks; TD.note = ''; TD.loadedAt = cached.at; renderTodo(); return
  }
  try {
    let all = [], cursor = null
    do {
      const page = await todoist(`/tasks/filter?query=${encodeURIComponent('!no date')}&limit=200${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}`)
      all = all.concat(page.results || []); cursor = page.next_cursor
    } while (cursor && all.length < 400)
    TD.tasks = all.filter((t) => !t.checked).map((t) => ({ id: String(t.id), t: stripMd(t.content || ''), due: (t.due && t.due.date || '').slice(0, 10), pri: t.priority || 1 }))
      .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : b.pri - a.pri)) // like Todoist's Upcoming: soonest first, overdue at the top
    TD.note = ''; TD.loadedAt = Date.now()
    store.set(TODOIST_CACHE, { at: TD.loadedAt, tasks: TD.tasks, token: conn.todoist.slice(-6) })
  } catch (e) {
    TD.note = e.code === 'auth' ? "todoist didn't accept the token" : "couldn't reach todoist"
    if (e.code === 'auth') TD.tasks = []
  }
  renderTodo()
}
// a task typed without a date still belongs on today's list
const hasDate = (t) => /\b(today|tonight|tomorrow|tmrw|mon|tue|wed|thu|fri|sat|sun|next|every|in \d+|\d{1,2}\/\d{1,2}|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\b/i.test(t)

/* ---------- today list ---------- */
const DEFAULT_TODOS = []
let todos = store.get('agents-todos', DEFAULT_TODOS)
if (!Array.isArray(todos)) todos = []
const todoEl = document.getElementById('todo')
const saveTodos = () => store.set('agents-todos', todos)
function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n }
function renderTodo() {
  if (TD.tasks) return renderTodoist()
  todoEl.querySelector('header span').textContent = 'today'
  todoEl.querySelector('.w-note').hidden = true
  todoEl.querySelector('input').placeholder = 'add a task'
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
// "late", "tomorrow", a weekday this week, or the date
function dueWord(due, today) {
  if (due < today) return 'late'
  const d = new Date(due + 'T12:00:00'), k = Math.round((d - new Date(today + 'T12:00:00')) / 864e5)
  return k === 1 ? 'tomorrow' : k < 7 ? DAY_NAMES[d.getDay()] : `${d.getMonth() + 1}/${d.getDate()}`
}
function renderTodoist() {
  const live = TD.tasks.filter((t) => !TD.done.has(t.id))
  const today = todayKey()
  todoEl.querySelector('header span').textContent = 'upcoming'
  todoEl.querySelector('header em').textContent = `${live.filter((t) => t.due <= today).length} today`
  todoEl.querySelector('input').placeholder = 'add to todoist, due today'
  const ul = todoEl.querySelector('ul'); ul.replaceChildren()
  const ordered = [...live, ...TD.done.values()]
  for (const t of ordered.slice(0, 8)) {
    const done = TD.done.has(t.id)
    const li = el('li', `${done ? 'done' : ''}${t.busy ? ' busy' : ''} p${t.pri}`)
    const ck = el('button', 'ck'); ck.dataset.id = t.id; ck.setAttribute('aria-label', `${done ? 'Undo' : 'Done'}: ${t.t}`)
    const span = el('span', '', t.t); span.title = t.t
    li.append(ck, span)
    if (t.due && t.due !== today && !done) li.append(el('small', t.due < today ? 'late' : '', dueWord(t.due, today)))
    ul.append(li)
  }
  if (ordered.length > 8) ul.append(el('li', 'more', `+${ordered.length - 8} more`))
  if (!ordered.length) ul.append(el('li', 'more', 'nothing upcoming'))
  const note = todoEl.querySelector('.w-note'); note.textContent = TD.note; note.hidden = !TD.note
}
async function toggleTodoist(id) {
  const done = TD.done.get(id), task = TD.tasks.find((t) => t.id === id)
  if (!done && task) {
    TD.done.set(id, { ...task, busy: true }); renderTodo(); celebrate()
    try { await todoist(`/tasks/${encodeURIComponent(id)}/close`, { method: 'POST' }); TD.done.get(id).busy = false; TD.note = ''; store.set(TODOIST_CACHE, null) }
    catch (e) { TD.done.delete(id); TD.note = e.code === 'auth' ? "todoist didn't accept the token" : "couldn't complete that in todoist" }
  } else if (done && !done.busy) {
    done.busy = true; renderTodo()
    try { await todoist(`/tasks/${encodeURIComponent(id)}/reopen`, { method: 'POST' }); TD.done.delete(id); TD.note = ''; store.set(TODOIST_CACHE, null); loadTodoist(true) }
    catch { done.busy = false; TD.note = "couldn't reopen that in todoist" }
  }
  renderTodo()
}
async function addTodoist(text) {
  try { await todoist('/tasks/quick', { method: 'POST', body: { text: hasDate(text) ? text : `${text} today` } }); TD.note = '' }
  catch (e) { TD.note = e.code === 'auth' ? "todoist didn't accept the token" : "couldn't add that to todoist" }
  await loadTodoist(true)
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
  if (TD.tasks) { if (ck) toggleTodoist(ck.dataset.id); return }
  if (rm) { todos = todos.filter((t) => t.id !== rm.dataset.rm); saveTodos(); renderTodo(); return }
  if (!ck) return
  const t = todos.find((x) => x.id === ck.dataset.id); if (!t) return
  t.done = !t.done; saveTodos(); renderTodo()
  if (t.done) celebrate()
})
todoEl.querySelector('form').addEventListener('submit', (e) => {
  e.preventDefault()
  const input = todoEl.querySelector('input'), v = input.value.trim(); if (!v) return
  if (TD.tasks) { input.value = ''; addTodoist(v); return }
  todos.push({ id: String(Date.now()), t: v, done: false }); saveTodos(); renderTodo(); input.value = ''
})
// another open tab changed the list
addEventListener('storage', (e) => { if (e.key === 'agents-todos') { todos = store.get('agents-todos', []); renderTodo() } })

/* ---------- calendar card: the time, the week ahead, and your events ---------- */
// Events are typed in plain words ("fri 3pm coffee", "tomorrow standup 10am", "12/4 dentist") and kept in
// this browser. Tap the time to open the card and see the week's agenda.
const calEl = document.getElementById('cal')
let events = store.get('agents-events', [])
if (!Array.isArray(events)) events = []
const saveEvents = () => store.set('agents-events', events)
const DAY_NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const sameDay = (a, b) => startOfDay(a).getTime() === startOfDay(b).getTime()
const fmtTime = (d) => { const h = d.getHours(), m = d.getMinutes(); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}` }
function dayWord(d, now) {
  const k = Math.round((startOfDay(d) - startOfDay(now)) / 864e5)
  return k === 0 ? 'today' : k === 1 ? 'tomorrow' : k < 7 ? DAY_NAMES[d.getDay()] : `${d.getMonth() + 1}/${d.getDate()}`
}
/** Reads a day and a time out of a short phrase; whatever is left is the title. */
function parseEvent(text, now = new Date()) {
  const words = text.trim().split(/\s+/).filter(Boolean)
  const take = (re) => { const i = words.findIndex((w) => re.test(w.toLowerCase())); return i < 0 ? null : words.splice(i, 1)[0].toLowerCase() }
  let day = startOfDay(now), dayGiven = true, w
  if ((w = take(/^(today|tonight)$/))) { /* today */ }
  else if ((w = take(/^(tomorrow|tmrw|tmr)$/))) day.setDate(day.getDate() + 1)
  else if ((w = take(/^(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(day|nesday|sday|rsday|urday)?$/))) day.setDate(day.getDate() + ((DAY_NAMES.indexOf(w.slice(0, 3)) - day.getDay() + 7) % 7))
  else if ((w = take(/^\d{1,2}\/\d{1,2}$/))) {
    const [mo, d] = w.split('/').map(Number)
    day = new Date(now.getFullYear(), mo - 1, d)
    if (day < startOfDay(now)) day.setFullYear(day.getFullYear() + 1)
  } else dayGiven = false
  let allDay = true
  const tw = take(/^(\d{1,2})(:\d{2})?(am|pm|a|p)$|^\d{1,2}:\d{2}$|^(noon|midnight)$/)
  if (tw) {
    allDay = false
    let h = 0, m = 0
    if (tw === 'noon') h = 12
    else if (tw !== 'midnight') {
      const [, hh, mm, ap] = tw.match(/^(\d{1,2})(?::(\d{2}))?(am|pm|a|p)?$/)
      h = Number(hh) % 12; m = Number(mm || 0)
      if (ap ? ap[0] === 'p' : Number(hh) >= 12 || (Number(hh) < 8 && Number(hh) > 0)) h += 12
      if (!ap && Number(hh) === 12) h = 12
    }
    day.setHours(h, m, 0, 0)
    if (!dayGiven && day < now) day.setDate(day.getDate() + 1) // a time that's passed means tomorrow
  }
  if (tw) { const i = words.findIndex((x) => x.toLowerCase() === 'at'); if (i >= 0) words.splice(i, 1) } // "coffee at 3pm"
  return { at: day, allDay, title: words.join(' ') || 'event' }
}
// events from calendar links, refreshed every few minutes
// Calendar feeds are cached for every open tab, fetched at most every 30 minutes by one tab at a time, and left
// alone for an hour when Google says it's had too many requests (429). The last events keep showing meanwhile.
const FEED_CACHE = 'agents-feed-cache', FEED_LOCK = 'agents-feed-lock'
const FEED_FRESH = 30 * 60 * 1000, FEED_BACKOFF = 60 * 60 * 1000, FEED_WINDOW = 31 * 864e5
const FEEDS = { events: [], note: '', loadedAt: 0 }
const feedUrls = () => conn.calendars.map((u) => u.trim().replace(/^webcal:/i, 'https:')).filter((u) => /^https:\/\//i.test(u))
function showFeeds() {
  const cache = store.get(FEED_CACHE, {}), urls = feedUrls(), now = Date.now()
  const seen = new Set() // the same event shared into two calendars shows once
  FEEDS.events = urls.flatMap((u) => (cache[u] && cache[u].events) || [])
    .map((e) => ({ ...e, at: new Date(e.at), end: new Date(e.end) }))
    .filter((e) => { const k = e.title + '|' + e.at.getTime(); if (seen.has(k)) return false; seen.add(k); return true })
  const limited = urls.filter((u) => cache[u] && cache[u].retryAt > now)
  const failed = urls.filter((u) => cache[u] && cache[u].error && !(cache[u].retryAt > now))
  const missing = urls.filter((u) => !cache[u] || !cache[u].events)
  if (limited.length) {
    const at = new Date(Math.max(...limited.map((u) => cache[u].retryAt)))
    FEEDS.note = `google is limiting calendar requests, trying again at ${fmtTime(at)}`
  } else if (failed.length) FEEDS.note = failed.length === urls.length ? "couldn't load your calendars" : `couldn't load ${failed.length} of ${urls.length} calendars`
  else FEEDS.note = missing.length && urls.length ? 'loading calendars…' : ''
  FEEDS.loadedAt = Math.max(0, ...urls.map((u) => (cache[u] && cache[u].at) || 0))
  renderCal()
}
async function loadCalendars(force = false) {
  const urls = feedUrls(), now = Date.now()
  const cache = store.get(FEED_CACHE, {})
  // forget feeds that were removed
  for (const u of Object.keys(cache)) if (!urls.includes(u)) delete cache[u]
  store.set(FEED_CACHE, cache)
  const due = urls.filter((u) => {
    const c = cache[u]
    if (!c) return true
    if (c.retryAt > now) return false
    return force || !c.at || now - c.at > FEED_FRESH
  })
  // another tab is already fetching: wait for its results to arrive through storage
  const lock = store.get(FEED_LOCK, 0)
  if (!due.length || now - lock < 90 * 1000) { showFeeds(); return }
  store.set(FEED_LOCK, now)
  showFeeds()
  const from = startOfDay(new Date()).getTime()
  await Promise.all(due.map(async (u) => {
    const prev = cache[u] || {}
    try {
      const r = await hostFetch(u)
      if (r.status === 429) { cache[u] = { ...prev, retryAt: Date.now() + FEED_BACKOFF, error: 'limited' }; return }
      if (r.status >= 400 || !/BEGIN:VCALENDAR/.test(r.text)) { cache[u] = { ...prev, at: Date.now(), error: 'bad feed ' + r.status }; return }
      const evs = eventsFromICS(r.text, from, from + FEED_WINDOW)
      cache[u] = { at: Date.now(), events: evs.map((e) => ({ title: e.title, at: e.at.toISOString(), end: e.end.toISOString(), allDay: e.allDay })) }
    } catch {
      cache[u] = { ...prev, at: Date.now(), error: 'network' }
    }
  }))
  store.set(FEED_CACHE, cache)
  store.set(FEED_LOCK, 0)
  showFeeds()
}
function upcoming(now = new Date()) {
  const from = startOfDay(now)
  const mine = events.map((e) => ({ ...e, at: new Date(e.at) }))
  return [...mine, ...FEEDS.events.map((e) => ({ ...e, feed: true }))].filter((e) => e.at >= from || (e.end && e.end > from)).sort((a, b) => a.at - b.at)
}
function renderCal() {
  const now = new Date(), L = 'SMTWTFS'
  const h = now.getHours(), m = now.getMinutes()
  calEl.querySelector('.time').textContent = `${h % 12 || 12}:${String(m).padStart(2, '0')}`
  calEl.querySelector('.ampm').textContent = h < 12 ? 'am' : 'pm'
  calEl.querySelector('.date').textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).toLowerCase()
  // forget events from before today
  const kept = events.filter((e) => new Date(e.at) >= startOfDay(now))
  if (kept.length !== events.length) { events = kept; saveEvents() }
  const list = upcoming(now)
  const strip = calEl.querySelector('.cal-strip'); strip.replaceChildren()
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
    const cell = el('span', i ? 'd' : 'd today'); cell.append(el('i', '', L[d.getDay()]), String(d.getDate()))
    if (list.some((e) => sameDay(e.at, d))) cell.append(el('b'))
    strip.append(cell)
  }
  // the next thing coming up, shown even when the card is closed
  const next = list.find((e) => e.allDay ? sameDay(e.at, now) || e.at > now : e.at > now)
  const nextEl = calEl.querySelector('.cal-next'); nextEl.replaceChildren()
  if (next) nextEl.append(el('span', '', `next · ${dayWord(next.at, now)}${next.allDay ? '' : ' ' + fmtTime(next.at)}`), next.title)
  nextEl.hidden = !next
  // the week's agenda, grouped by day
  const agenda = calEl.querySelector('.cal-agenda'); agenda.replaceChildren()
  const week = list.filter((e) => e.at < new Date(now.getFullYear(), now.getMonth(), now.getDate() + 14))
  let lastDay = null
  for (const e of week) {
    if (!lastDay || !sameDay(lastDay, e.at)) { agenda.append(el('li', 'day', dayWord(e.at < startOfDay(now) ? now : e.at, now))); lastDay = e.at < startOfDay(now) ? now : e.at }
    const li = el('li', e.at < now && !e.allDay ? 'ev past' : 'ev')
    li.append(el('span', 'when', e.allDay ? 'all day' : fmtTime(e.at)), el('span', 'what', e.title))
    if (!e.feed) { const rm = el('button', 'rm', '×'); rm.dataset.ev = e.id; rm.setAttribute('aria-label', `Remove ${e.title}`); li.append(rm) }
    agenda.append(li)
  }
  if (!week.length) agenda.append(el('li', 'empty', 'nothing in the next two weeks'))
  const note = calEl.querySelector('.w-note'); note.textContent = FEEDS.note; note.hidden = !FEEDS.note
}
calEl.querySelector('.cal-head').addEventListener('click', () => {
  const open = calEl.classList.toggle('open')
  calEl.querySelector('.cal-head').setAttribute('aria-expanded', String(open))
  if (open) calEl.querySelector('input').focus()
})
calEl.addEventListener('click', (e) => {
  const rm = e.target.closest('[data-ev]')
  if (rm) { events = events.filter((x) => x.id !== rm.dataset.ev); saveEvents(); renderCal() }
})
calEl.querySelector('form').addEventListener('submit', (e) => {
  e.preventDefault()
  const input = calEl.querySelector('input'), v = input.value.trim(); if (!v) return
  const ev = parseEvent(v)
  events.push({ id: String(Date.now()), at: ev.at.toISOString(), allDay: ev.allDay, title: ev.title }); saveEvents(); renderCal(); input.value = ''
})
addEventListener('storage', (e) => { if (e.key === 'agents-events') { events = store.get('agents-events', []); renderCal() } })

/* ---------- the connect panel ---------- */
const connectEl = document.getElementById('connect')
const connectForm = connectEl.querySelector('form')
function openConnect() {
  connectForm.elements.todoist.value = conn.todoist || ''
  connectForm.elements.calendars.value = conn.calendars.join('\n')
  connectEl.querySelector('.c-status').textContent = ''
  connectEl.hidden = false
  connectForm.elements.todoist.focus()
}
const closeConnect = () => { connectEl.hidden = true }
switcher.querySelector('.connect').addEventListener('click', () => (connectEl.hidden ? openConnect() : closeConnect()))
connectEl.querySelector('.c-cancel').addEventListener('click', closeConnect)
connectEl.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeConnect() })
connectForm.addEventListener('submit', async (e) => {
  e.preventDefault()
  conn.todoist = connectForm.elements.todoist.value.trim()
  conn.calendars = connectForm.elements.calendars.value.split(/\s+/).map((u) => u.trim()).filter(Boolean)
  saveConn()
  const status = connectEl.querySelector('.c-status')
  status.textContent = 'connecting…'
  TD.done.clear()
  await Promise.all([loadTodoist(true), loadCalendars(true)])
  const parts = []
  if (conn.todoist) parts.push(TD.note || `todoist connected · ${TD.tasks ? TD.tasks.length : 0} for today`)
  if (conn.calendars.length) parts.push(FEEDS.note || `${conn.calendars.length} calendar${conn.calendars.length > 1 ? 's' : ''} connected · ${FEEDS.events.length} events in the next two weeks`)
  status.textContent = parts.join(' · ') || 'disconnected'
  if (!TD.note && !FEEDS.note) setTimeout(closeConnect, 1200)
})

/* ---------- Dia: tell the host which parts of the page take clicks ---------- */
// In Dia the page sits underneath Dia's own new tab screen. The DiaTweaks host asks for the rectangles that
// should receive clicks and typing (the cards, the switcher and the robots) and sends those to the page.
let lastHits = ''
function reportHits() {
  const host = window.webkit?.messageHandlers?.agentsHits
  if (!host) return
  const rects = []
  for (const n of [todoEl, calEl, switcher, connectEl]) { const r = n.getBoundingClientRect(); if (r.width && r.height) rects.push([r.x, r.y, r.width, r.height]) }
  if (S && S.bots && S.v) {
    const v = S.v
    for (const b of S.bots) rects.push([v.cx + (b.x - (S.cam || 0) - 30) * v.s, v.gy + (b.y + b.dy - 72) * v.s, 60 * v.s, 72 * v.s])
  }
  const key = rects.map((r) => r.map(Math.round).join(',')).join(';')
  if (key !== lastHits) { lastHits = key; host.postMessage(rects.map((r) => r.map(Math.round))) }
}
setInterval(reportHits, 250)

/* ---------- start ---------- */
resize()
show(pinned ? SCENES.find((s) => s.id === pinned) || byClock() : byClock())
renderTodo(); renderCal()
loadTodoist(); loadCalendars()
// only the visible tab refreshes; Todoist every two minutes, calendars when their cache goes stale
setInterval(() => { if (!document.hidden) loadTodoist() }, 2 * 60 * 1000)
setInterval(() => { if (!document.hidden) loadCalendars() }, 5 * 60 * 1000)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return
  if (Date.now() - TD.loadedAt > 60000) loadTodoist()
  loadCalendars()
})
// another tab fetched something: show it here too
addEventListener('storage', (e) => {
  if (e.key === FEED_CACHE) showFeeds()
  if (e.key === TODOIST_CACHE && e.newValue && conn.todoist) { const c = store.get(TODOIST_CACHE, null); if (c && c.tasks) { TD.tasks = c.tasks; TD.loadedAt = c.at; renderTodo() } }
  if (e.key === 'agents-connections') { conn = store.get('agents-connections', conn); loadTodoist(); loadCalendars() }
})
requestAnimationFrame(frame)
setInterval(() => { renderCal(); if (!pinned) show(byClock()) }, 30000)
