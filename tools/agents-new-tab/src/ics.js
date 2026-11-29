// Reads iCalendar (.ics) feeds, like Google Calendar's "secret address in iCal format", into a flat list of
// event instances inside a time window. Handles all-day and timed events, time zones (via Intl), recurring
// events (daily, weekly, monthly and yearly rules with INTERVAL, COUNT, UNTIL, BYDAY and BYMONTHDAY), EXDATEs,
// moved or cancelled single instances (RECURRENCE-ID), and cancelled events.

const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

/** Unfolds continuation lines and splits a feed into [name, params, value] triples. */
function lines(text) {
  const raw = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/)
  const out = []
  for (const line of raw) {
    const colon = line.indexOf(':')
    if (colon < 0) continue
    const [name, ...params] = line.slice(0, colon).split(';')
    const p = {}
    for (const kv of params) { const i = kv.indexOf('='); if (i > 0) p[kv.slice(0, i).toUpperCase()] = kv.slice(i + 1).replace(/^"|"$/g, '') }
    out.push([name.toUpperCase(), p, line.slice(colon + 1)])
  }
  return out
}
const unescape = (s) => s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim()

// offset (ms) of a time zone from UTC at a given instant
function tzOffset(ms, tz) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]))
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ms
}
/** A wall-clock time in a zone ("floating" uses the viewer's zone) as a Date. */
function zoned(w, tz) {
  if (!tz) return new Date(w.y, w.m, w.d, w.h, w.mi, w.s)
  if (tz === 'UTC') return new Date(Date.UTC(w.y, w.m, w.d, w.h, w.mi, w.s))
  const guess = Date.UTC(w.y, w.m, w.d, w.h, w.mi, w.s)
  let ms = guess - tzOffset(guess, tz)
  ms = guess - tzOffset(ms, tz)
  return new Date(ms)
}
function validZone(tz) { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true } catch { return false } }

/** Parses a DTSTART-style value into { wall, tz, allDay }. */
function stamp(value, params) {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/)
  if (!m) return null
  const wall = { y: +m[1], m: +m[2] - 1, d: +m[3], h: +(m[4] || 0), mi: +(m[5] || 0), s: +(m[6] || 0) }
  const allDay = params.VALUE === 'DATE' || !m[4]
  const tz = allDay ? null : m[7] ? 'UTC' : params.TZID && validZone(params.TZID) ? params.TZID : null
  return { wall, tz, allDay }
}
const toDate = (st) => zoned(st.wall, st.tz)
// wall-clock arithmetic on dates (no time zone involved)
const addDays = (w, n) => { const d = new Date(Date.UTC(w.y, w.m, w.d + n)); return { ...w, y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() } }
const dow = (w) => new Date(Date.UTC(w.y, w.m, w.d)).getUTCDay()
const daysIn = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate()

function parseRule(value) {
  const r = {}
  for (const part of value.split(';')) { const [k, v] = part.split('='); if (k) r[k.toUpperCase()] = v }
  return {
    freq: r.FREQ,
    interval: Math.max(1, +(r.INTERVAL || 1)),
    count: r.COUNT ? +r.COUNT : null,
    until: r.UNTIL ? stamp(r.UNTIL, {}) : null,
    byday: r.BYDAY ? r.BYDAY.split(',').map((x) => { const m = x.match(/^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/); return m ? { n: m[1] ? +m[1] : 0, day: DAY_CODES.indexOf(m[2]) } : null }).filter(Boolean) : null,
    bymonthday: r.BYMONTHDAY ? r.BYMONTHDAY.split(',').map(Number) : null,
  }
}
// the nth (1-based, or negative from the end) given weekday of a month
function nthWeekday(y, m, day, n) {
  const days = []
  for (let d = 1; d <= daysIn(y, m); d++) if (new Date(Date.UTC(y, m, d)).getUTCDay() === day) days.push(d)
  const d = n > 0 ? days[n - 1] : days[days.length + n]
  return d ? { y, m, d } : null
}

/** Every start (as wall clock) of a recurring event, in order, stopping once past `endMs` or the rule's end. */
function* occurrences(start, rule, fromMs, endMs) {
  const s = start.wall
  const untilMs = rule.until ? toDate({ ...rule.until, tz: rule.until.tz || start.tz }).getTime() : Infinity
  let emitted = 0
  const emit = (w) => {
    const at = toDate({ wall: w, tz: start.tz })
    if (at.getTime() < toDate(start).getTime()) return 'skip'
    if (at.getTime() > untilMs || at.getTime() > endMs || (rule.count !== null && emitted >= rule.count)) return 'stop'
    emitted++
    return at
  }
  // series without a COUNT can skip straight to just before the window
  let i0 = 0
  if (rule.count === null && (rule.freq === 'DAILY' || rule.freq === 'WEEKLY')) {
    const span = (rule.freq === 'DAILY' ? 1 : 7) * rule.interval * 86400000
    i0 = Math.max(0, Math.floor((fromMs - toDate(start).getTime()) / span) - 1)
  }
  for (let i = i0; i < i0 + 3000; i++) {
    let candidates = []
    if (rule.freq === 'DAILY') candidates = [addDays(s, i * rule.interval)]
    else if (rule.freq === 'WEEKLY') {
      const weekStart = addDays(s, -((dow(s) + 6) % 7) + i * 7 * rule.interval) // weeks start on Monday
      const days = rule.byday ? rule.byday.map((b) => b.day) : [dow(s)]
      candidates = days.map((d) => addDays(weekStart, (d + 6) % 7)).sort((a, b) => Date.UTC(a.y, a.m, a.d) - Date.UTC(b.y, b.m, b.d))
    } else if (rule.freq === 'MONTHLY') {
      const t = s.m + i * rule.interval, y = s.y + Math.floor(t / 12), m = ((t % 12) + 12) % 12
      if (rule.byday) candidates = rule.byday.map((b) => (b.n ? nthWeekday(y, m, b.day, b.n) : null)).filter(Boolean)
      else candidates = (rule.bymonthday || [s.d]).map((d) => (d < 0 ? daysIn(y, m) + d + 1 : d)).filter((d) => d <= daysIn(y, m)).map((d) => ({ y, m, d }))
      candidates = candidates.map((c) => ({ ...s, ...c })).sort((a, b) => a.d - b.d)
    } else if (rule.freq === 'YEARLY') {
      const y = s.y + i * rule.interval
      if (s.d <= daysIn(y, s.m)) candidates = [{ ...s, y }]
    } else return
    for (const w of candidates) {
      const r = emit(w)
      if (r === 'stop') return
      if (r !== 'skip') yield r
    }
  }
}

/**
 * Events from a feed that overlap [fromMs, toMs), as { title, at, end, allDay, uid }, sorted by start.
 * `calendar` names the feed on each event.
 */
export function eventsFromICS(text, fromMs, toMs, calendar = '') {
  const vevents = []
  let cur = null, depth = 0
  for (const [name, params, value] of lines(text)) {
    if (name === 'BEGIN') { if (value === 'VEVENT' && depth === 0) cur = { exdates: [] }; else if (cur) depth++; continue }
    if (name === 'END') { if (value === 'VEVENT' && cur && depth === 0) { vevents.push(cur); cur = null } else if (cur) depth--; continue }
    if (!cur || depth) continue
    if (name === 'SUMMARY') cur.title = unescape(value)
    else if (name === 'UID') cur.uid = value
    else if (name === 'STATUS') cur.status = value.toUpperCase()
    else if (name === 'DTSTART') cur.start = stamp(value, params)
    else if (name === 'DTEND') cur.endStamp = stamp(value, params)
    else if (name === 'DURATION') cur.duration = value
    else if (name === 'RRULE') cur.rule = parseRule(value)
    else if (name === 'RECURRENCE-ID') cur.recurrenceId = stamp(value, params)
    else if (name === 'EXDATE') for (const v of value.split(',')) { const st = stamp(v, params); if (st) cur.exdates.push(toDate(st).getTime()) }
  }
  // single instances that were moved or cancelled replace the series' own occurrence at that time
  const overridden = new Set()
  for (const e of vevents) if (e.recurrenceId && e.uid) overridden.add(e.uid + '@' + toDate(e.recurrenceId).getTime())
  const out = []
  const length = (e) => {
    if (e.endStamp) return toDate(e.endStamp) - toDate(e.start)
    const d = e.duration && e.duration.match(/P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/)
    if (d) return (((+d[1] || 0) * 7 + (+d[2] || 0)) * 86400 + (+d[3] || 0) * 3600 + (+d[4] || 0) * 60) * 1000
    return e.start.allDay ? 86400000 : 0
  }
  for (const e of vevents) {
    if (!e.start || e.status === 'CANCELLED') continue
    const len = length(e), title = e.title || '(busy)'
    const push = (at) => { const end = new Date(at.getTime() + len); if (end.getTime() > fromMs && at.getTime() < toMs) out.push({ title, at, end, allDay: e.start.allDay, uid: e.uid, calendar }) }
    if (e.rule && !e.recurrenceId) {
      for (const at of occurrences(e.start, e.rule, fromMs, toMs)) {
        const ms = at.getTime()
        if (e.exdates.includes(ms) || overridden.has(e.uid + '@' + ms)) continue
        push(at)
      }
    } else push(toDate(e.start))
  }
  return out.sort((a, b) => a.at - b.at)
}
