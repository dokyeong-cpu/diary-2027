(() => {
'use strict';

/* ---------- basics ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.32,.72,0,1)';
const D = ms => (RM ? 0 : ms);
const html = s => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild; };
document.addEventListener('touchstart', () => {}, { passive: true }); // enables :active on iOS
document.addEventListener('contextmenu', e => { if (e.target.closest('.grid,.sw,.hd')) e.preventDefault(); });

// Animate from keyframe[0] to keyframe[last]; the last frame stays as inline style.
function tween(el, kf, dur = 420, ease = EASE) {
  return new Promise(res => {
    const fin = kf[kf.length - 1];
    if (!D(dur) || !el.animate) { Object.assign(el.style, fin); res(); return; }
    const a = el.animate(kf, { duration: D(dur), easing: ease });
    Object.assign(el.style, fin);
    a.onfinish = res; a.oncancel = res;
  });
}

/* ---------- dates ---------- */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DOW1 = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
const addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const diffD = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
const todayS = () => ymd(new Date());
const dowMon = s => (pd(s).getDay() + 6) % 7; // 0 = Monday
const monday = s => addD(s, -dowMon(s));
const fmtLong = s => { const d = pd(s); return `${DOW3[d.getDay()]}, ${MON[d.getMonth()]} ${d.getDate()}`; };
const fmtShort = s => { const d = pd(s); return `${MON[d.getMonth()]} ${d.getDate()}`; };
const addMin = (t, n) => { const [h, m] = t.split(':').map(Number); let x = Math.min(23 * 60 + 59, Math.max(0, h * 60 + m + n)); return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`; };

// Korean public holidays (2027), shown in red.
const HOL = {
  '2027-01-01': '신정', '2027-02-06': '설날 연휴', '2027-02-07': '설날', '2027-02-08': '설날 연휴', '2027-02-09': '대체공휴일',
  '2027-03-01': '삼일절', '2027-05-01': '노동절', '2027-05-03': '대체공휴일', '2027-05-05': '어린이날', '2027-05-13': '부처님오신날',
  '2027-06-06': '현충일', '2027-07-17': '제헌절', '2027-07-19': '대체공휴일', '2027-08-15': '광복절', '2027-08-16': '대체공휴일',
  '2027-09-14': '추석 연휴', '2027-09-15': '추석', '2027-09-16': '추석 연휴', '2027-10-03': '개천절', '2027-10-04': '대체공휴일',
  '2027-10-09': '한글날', '2027-10-11': '대체공휴일', '2027-12-25': '크리스마스', '2027-12-27': '대체공휴일',
  '2026-12-25': '크리스마스'
};

/* ---------- store ----------
   events: {id, title, color:'cream'|'mint', allDay, start, end (YYYY-MM-DD), startTime, endTime ('HH:MM'|null),
            note, source:'app'|'ical', extUid, createdAt, updatedAt}   ← shaped for .ics export/import later
   todos:  {id, date, text, done, order, updatedAt}
   diary:  {'YYYY-MM-DD': text}
   goals:  {id, month:'YYYY-MM', text, done}
   habits: {id, name, len:7|14|30, days:[Mon..Sun bools], start, checks:{date:true}, createdAt}
*/
const KEY = 'diary.v1';
const blank = () => ({ v: 1, events: [], todos: [], diary: {}, goals: [], habits: [], settings: {} });
let db;
try { db = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch { db = blank(); }
{ const b = blank(); for (const k in b) if (!(k in db)) db[k] = b[k]; }
function save() {
  db.updatedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { toast('Could not save'); }
}
try { navigator.storage?.persist?.(); } catch {}
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const evSort = (a, b) => (b.allDay - a.allDay) || (b.end > b.start) - (a.end > a.start) || String(a.startTime).localeCompare(String(b.startTime)) || a.createdAt - b.createdAt;
const eventsOn = d => db.events.filter(e => e.start <= d && d <= e.end).sort(evSort);
const hEnd = h => addD(h.start, h.len - 1);
const hSched = (h, d) => d >= h.start && d <= hEnd(h) && h.days[dowMon(d)];

/* ---------- icons ---------- */
const CHEV = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M10 3L5 8l5 5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const PLUS = (s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 4v12M4 10h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const BIGPLUS = '<svg width="22" height="22" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 3.5v13M3.5 10h13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
const CHECK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2 6.8-7.4" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const DOTS = '<svg width="16" height="4" viewBox="0 0 16 4" aria-hidden="true"><circle cx="2" cy="2" r="1.4" fill="currentColor"/><circle cx="8" cy="2" r="1.4" fill="currentColor"/><circle cx="14" cy="2" r="1.4" fill="currentColor"/></svg>';
const GEAR = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.5"/><path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2L5.5 5.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
const ARR = d => `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="${d < 0 ? 'M10 3L5 8l5 5' : 'M6 3l5 5-5 5'}" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* ---------- app state ---------- */
const now0 = new Date();
const st = { tab: 'monthly', y: now0.getFullYear(), m: now0.getMonth(), daily: todayS(), hweek: monday(todayS()), year: now0.getFullYear() };
const app = $('#app'), root = $('#root'), layer = $('#layer');
const tabEl = n => $('#tab-' + n);

/* ---------- gestures ---------- */
// One pointer gesture: tap, long-press or horizontal swipe. Vertical moves are left to the scroller.
function track(e0, { tap, long, swipe, press }) {
  if (e0.button > 0) return;
  const x0 = e0.clientX, y0 = e0.clientY, t0 = performance.now();
  let mode = null, pt = null, lt = null, last = { x: x0, t: t0 }, v = 0;
  if (press) pt = setTimeout(() => press(true), 90);
  if (long) lt = setTimeout(() => { if (!mode) { mode = 'long'; long(); } }, 480);
  const clear = () => { clearTimeout(pt); clearTimeout(lt); };
  const mv = e => {
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (!mode && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      clear(); press?.(false);
      mode = swipe && Math.abs(dx) > Math.abs(dy) * 1.15 ? 'swipe' : 'none';
      if (mode === 'swipe') swipe.start?.();
    }
    if (mode === 'swipe') {
      const t = performance.now(); v = (e.clientX - last.x) / Math.max(1, t - last.t); last = { x: e.clientX, t };
      swipe.move(dx, dy);
    }
  };
  const up = e => {
    clear(); press?.(false);
    removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    if (mode === 'swipe') swipe.end(e.clientX - x0, v, e.type === 'pointercancel');
    else if (!mode && e.type === 'pointerup') tap?.();
  };
  addEventListener('pointermove', mv, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}

// Horizontal page swipe with rubber-band follow, then slide to the neighbouring page.
function pager(getEl, step) {
  return {
    move(dx) { const el = getEl(); if (!el) return; el.style.transform = `translateX(${dx * 0.55}px)`; el.style.opacity = String(1 - Math.min(0.5, Math.abs(dx) / 700)); },
    end(dx, v, cancel) {
      const el = getEl(); if (!el) return;
      const go = !cancel && (Math.abs(dx) > 60 || Math.abs(v) > 0.45) ? (dx < 0 ? 1 : -1) : 0;
      if (!go) { tween(el, [{ transform: el.style.transform, opacity: el.style.opacity }, { transform: 'none', opacity: '1' }], 380); return; }
      slide(el, go, step);
    }
  };
}
async function slide(el, dir, step) {
  const w = el.offsetWidth || 360;
  await tween(el, [{ transform: el.style.transform || 'none', opacity: el.style.opacity || '1' }, { transform: `translateX(${-dir * w * 0.32}px)`, opacity: '0' }], 170, 'cubic-bezier(.4,0,1,1)');
  const nel = step(dir);
  const t = nel || el;
  t.style.transform = ''; t.style.opacity = '';
  tween(t, [{ transform: `translateX(${dir * w * 0.32}px)`, opacity: '0' }, { transform: 'none', opacity: '1' }], 380);
}
const enter = (els, dy = 8, dur = 320) => els.filter(Boolean).forEach((el, i) =>
  setTimeout(() => tween(el, [{ transform: `translateY(${dy}px)`, opacity: '0' }, { transform: 'none', opacity: '1' }], dur), i * 30));

/* ---------- navigation: tabs ---------- */
let tabBusy = false;
async function goTab(name, mode = 'fade') {
  if (name === st.tab || tabBusy) return;
  tabBusy = true;
  const from = tabEl(st.tab), to = tabEl(name);
  st.tab = name;
  $$('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.go === name));
  RENDER[name]();
  to.hidden = false;
  from.style.pointerEvents = 'none';
  if (mode === 'fade') {
    tween(from, [{ opacity: '1' }, { opacity: '0' }], 140, 'linear');
    await tween(to, [{ opacity: '0', transform: 'translateY(6px)' }, { opacity: '1', transform: 'none' }], 300);
  } else {
    const d = mode === 'fwd' ? 1 : -1;
    tween(from, [{ opacity: '1', transform: 'none' }, { opacity: '0', transform: `translateX(${-d * 16}%)` }], 300);
    await tween(to, [{ opacity: '0', transform: `translateX(${d * 28}%)` }, { opacity: '1', transform: 'none' }], 440);
  }
  from.hidden = true; from.style.cssText = ''; to.style.cssText = '';
  tabBusy = false;
}
$('#tabbar').addEventListener('click', e => {
  const b = e.target.closest('[data-go]'); if (!b) return;
  if (b.dataset.go === st.tab) { tabEl(st.tab).scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }); if (st.tab === 'daily' && st.daily !== todayS()) { st.daily = todayS(); renderDaily(true); } return; }
  if (b.dataset.go === 'daily' && st.tab !== 'daily') st.daily = st.daily || todayS();
  goTab(b.dataset.go);
});

/* ---------- navigation: pushed screens & sheets ---------- */
const stack = [];
const topEl = () => (stack.length ? stack[stack.length - 1].el : root);

function push(el) {
  const under = topEl();
  layer.append(el);
  tween(el, [{ transform: 'translateX(100%)' }, { transform: 'none' }], 460);
  tween(under, [{ transform: 'none' }, { transform: 'translateX(-25%)' }], 460);
  const s = { el, type: 'push', under };
  stack.push(s);
  // swipe from the left edge to go back
  el.addEventListener('pointerdown', e => {
    if (e.clientX > 28 || stack[stack.length - 1] !== s) return;
    const w = el.offsetWidth;
    track(e, {
      swipe: {
        move(dx) { const x = Math.max(0, dx); el.style.transform = `translateX(${x}px)`; under.style.transform = `translateX(${-25 + 25 * x / w}%)`; },
        end(dx, v, c) { if (!c && (dx > w * 0.33 || v > 0.5)) pop(); else { tween(el, [{ transform: el.style.transform }, { transform: 'none' }], 360); tween(under, [{ transform: under.style.transform }, { transform: 'translateX(-25%)' }], 360); } }
      }
    });
  });
  return s;
}
function pop() {
  const s = stack.pop(); if (!s) return Promise.resolve();
  if (s.type === 'sheet') return closeSheet(s);
  tween(s.under, [{ transform: s.under.style.transform || 'translateX(-25%)' }, { transform: 'none' }], 420).then(() => { s.under.style.transform = ''; });
  return tween(s.el, [{ transform: s.el.style.transform || 'none' }, { transform: 'translateX(100%)' }], 420).then(() => s.el.remove());
}

function openSheet(el) {
  const under = topEl();
  const bd = html('<div class="backdrop"></div>');
  layer.append(bd, el);
  el.prepend(html('<div class="dragzone"></div>'), html('<div class="grab"></div>'));
  app.style.background = '#000';
  tween(bd, [{ opacity: '0' }, { opacity: '1' }], 420);
  tween(el, [{ transform: 'translateY(100%)' }, { transform: 'none' }], 520);
  under.style.overflow = 'hidden';
  tween(under, [{ transform: 'none', borderRadius: '0px' }, { transform: 'scale(.93) translateY(4px)', borderRadius: '12px' }], 520);
  const s = { el, type: 'sheet', under, bd };
  stack.push(s);
  bd.addEventListener('click', () => closeTop(s));
  // drag the top of the sheet down to close
  $('.dragzone', el).addEventListener('pointerdown', e => {
    const h = el.offsetHeight; let y = 0;
    const v0 = { y: e.clientY, t: performance.now() }; let vel = 0;
    const mv = ev => { y = Math.max(0, ev.clientY - e.clientY); const t = performance.now(); vel = (ev.clientY - v0.y) / Math.max(1, t - v0.t); v0.y = ev.clientY; v0.t = t;
      el.style.transform = `translateY(${y}px)`; bd.style.opacity = String(1 - y / h);
      const p = 1 - Math.min(1, y / h); under.style.transform = `scale(${1 - 0.07 * p}) translateY(${4 * p}px)`; };
    const up = () => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      if (y > 120 || vel > 0.6) closeTop(s);
      else { tween(el, [{ transform: el.style.transform }, { transform: 'none' }], 380); tween(bd, [{ opacity: bd.style.opacity }, { opacity: '1' }], 380); tween(under, [{ transform: under.style.transform }, { transform: 'scale(.93) translateY(4px)' }], 380); }
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  return s;
}
function closeTop(s) { if (stack[stack.length - 1] === s) { stack.pop(); return closeSheet(s); } return Promise.resolve(); }
function closeSheet(s) {
  document.activeElement?.blur?.();
  tween(s.bd, [{ opacity: s.bd.style.opacity || '1' }, { opacity: '0' }], 380).then(() => s.bd.remove());
  tween(s.under, [{ transform: s.under.style.transform || 'scale(.93) translateY(4px)', borderRadius: '12px' }, { transform: 'none', borderRadius: '0px' }], 440)
    .then(() => { s.under.style.transform = s.under === root ? '' : s.under.style.transform; s.under.style.borderRadius = ''; s.under.style.overflow = ''; if (!stack.some(x => x.type === 'sheet')) app.style.background = ''; });
  return tween(s.el, [{ transform: s.el.style.transform || 'none' }, { transform: 'translateY(100%)' }], 440).then(() => s.el.remove());
}

function confirmBox(host, title, sub, okLabel = 'Delete') {
  return new Promise(res => {
    const dim = html('<div class="dim"></div>');
    const box = html(`<div class="dialog" role="alertdialog" aria-label="${esc(title)}"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}<div class="row2"><button class="btn line" data-r="0">Cancel</button><button class="btn dark" data-r="1">${esc(okLabel)}</button></div></div>`);
    host.append(dim, box);
    tween(dim, [{ opacity: '0' }, { opacity: '1' }], 250);
    tween(box, [{ opacity: '0', transform: 'translateY(16px) scale(.98)' }, { opacity: '1', transform: 'none' }], 380);
    const done = r => {
      tween(dim, [{ opacity: '1' }, { opacity: '0' }], 200).then(() => dim.remove());
      tween(box, [{ opacity: '1', transform: 'none' }, { opacity: '0', transform: 'translateY(10px)' }], 200).then(() => box.remove());
      res(r);
    };
    dim.onclick = () => done(false);
    box.onclick = e => { const b = e.target.closest('[data-r]'); if (b) done(b.dataset.r === '1'); };
  });
}
function toast(msg) {
  const t = html(`<div class="toast">${esc(msg)}</div>`); app.append(t);
  tween(t, [{ opacity: '0', transform: 'translate(-50%,10px)' }, { opacity: '1', transform: 'translate(-50%,0)' }], 300);
  setTimeout(() => tween(t, [{ opacity: '1' }, { opacity: '0' }], 300).then(() => t.remove()), 1800);
}

/* ---------- swipe-to-delete rows ---------- */
let openRow = null;
function closeOpenRow() { if (openRow) { const r = openRow; openRow = null; tween(r, [{ transform: r.style.transform }, { transform: 'none' }], 320); } }
function rowSwipe(e, row, onDelete) {
  if (openRow && openRow !== row) closeOpenRow();
  const base = row === openRow ? -80 : 0;
  track(e, {
    swipe: {
      move(dx) { let x = Math.min(0, base + dx); if (x < -80) x = -80 + (x + 80) * 0.35; row.style.transform = `translateX(${x}px)`; },
      end(dx, v) {
        const x = base + dx;
        if (x < -170 || (v < -1.1 && x < -40)) { onDelete(); return; }
        if (x < -40 || (base && x < -60)) { openRow = row; tween(row, [{ transform: row.style.transform }, { transform: 'translateX(-80px)' }], 320); }
        else { if (openRow === row) openRow = null; tween(row, [{ transform: row.style.transform }, { transform: 'none' }], 320); }
      }
    }
  });
}
async function collapse(wrap) {
  const row = $('.row', wrap);
  if (row) await tween(row, [{ transform: row.style.transform || 'none' }, { transform: 'translateX(-100%)' }], 220, 'cubic-bezier(.4,0,1,1)');
  const h = wrap.offsetHeight;
  await tween(wrap, [{ height: h + 'px', opacity: '1' }, { height: '0px', opacity: '0' }], 260);
  wrap.remove();
}
document.addEventListener('pointerdown', e => { if (openRow && !e.target.closest('.sw')) closeOpenRow(); }, true);

/* ===================== MONTHLY ===================== */
function monthHTML() {
  const { y, m } = st;
  const first = new Date(y, m, 1), gs = addD(ymd(first), -first.getDay()), ge = addD(gs, 41), td = todayS();
  // lanes for multi-day bands
  const multi = db.events.filter(e => e.end > e.start && e.end >= gs && e.start <= ge)
    .sort((a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end));
  const laneEnd = [], lane = {};
  for (const e of multi) { let l = 0; while (laneEnd[l] && laneEnd[l] >= e.start) l++; laneEnd[l] = e.end; lane[e.id] = l; }
  let weeks = '';
  for (let r = 0; r < 6; r++) {
    let cells = '';
    for (let c = 0; c < 7; c++) {
      const d = addD(gs, r * 7 + c), dd = pd(d), other = dd.getMonth() !== m;
      const hol = HOL[d];
      const evs = eventsOn(d);
      const bands = evs.filter(e => e.end > e.start);
      const maxBand = bands.reduce((a, e) => Math.max(a, lane[e.id] + 1), 0);
      const labels = [];
      if (hol && !other) labels.push(`<span class="lb red">${esc(hol)}</span>`);
      for (const e of evs) if (e.start === e.end || e.start === d || c === 0) labels.push(`<span class="lb">${esc(e.title)}</span>`);
      const room = Math.max(0, Math.floor((80 - 22 - maxBand * 11) / 14));
      let lb = labels.slice(0, room).join('');
      if (labels.length > room && room > 0) lb = labels.slice(0, room - 1).join('') + `<span class="more">+${labels.length - room + 1}</span>`;
      const bandHTML = bands.map(e => `<span class="band" style="bottom:${lane[e.id] * 11}px;background:var(--${e.color === 'mint' ? 'mint' : 'cream'})"></span>`).join('');
      const cls = ['cell', other && 'other', !other && (c === 0 || hol) && 'red', d === td && 'today'].filter(Boolean).join(' ');
      cells += `<div class="${cls}" data-date="${d}" role="button" aria-label="${fmtLong(d)}"><span class="n">${dd.getDate()}</span>${other ? '' : lb}${bandHTML}</div>`;
    }
    weeks += `<div class="week">${cells}</div>`;
  }
  const mk = `${y}-${pad(m + 1)}`;
  const goals = db.goals.filter(g => g.month === mk);
  return `
  <h1 style="margin-top:12px">${m + 1} ${MON[m]}</h1>
  <div class="grid">
    <div class="dow"><span class="s">SUN</span><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span></div>
    ${weeks}
  </div>
  <div class="goals">
    <div class="secthead"><h2>Monthly Goals</h2><button class="plus" data-act="newGoal" aria-label="Add goal">${PLUS()}</button></div>
    <div class="glist">${goals.length ? goals.map(g => `<div class="sw" data-id="${g.id}"><button class="del" data-act="delGoal">Delete</button><div class="row goal${g.done ? ' done' : ''}" data-act="goal"><span class="dot"></span><span>${esc(g.text)}</span></div></div>`).join('') : '<div class="empty">Add a goal for this month.</div>'}</div>
  </div>`;
}
function renderMonthly() {
  const t = tabEl('monthly');
  t.innerHTML = `<div class="page">
    <div class="head">
      <button class="pill" data-act="year" aria-label="${st.y}, see the year">${CHEV}${st.y}</button>
      <button class="corner" data-act="newEvent" aria-label="New event">${BIGPLUS}</button>
    </div>
    <div class="mpage">${monthHTML()}</div>
  </div>`;
}
function stepMonth(dir) {
  st.m += dir; if (st.m < 0) { st.m = 11; st.y--; } if (st.m > 11) { st.m = 0; st.y++; }
  renderMonthly();
  return $('.mpage', tabEl('monthly'));
}
{
  const t = tabEl('monthly');
  t.addEventListener('pointerdown', e => {
    const cell = e.target.closest('.cell');
    if (cell) {
      track(e, {
        press: on => cell.classList.toggle('press', on),
        tap: () => { if (cell.classList.contains('other')) { stepMonthTo(cell.dataset.date); return; } openDaily(cell.dataset.date); },
        long: () => { cell.classList.add('press'); setTimeout(() => cell.classList.remove('press'), 500); openEventSheet({ date: cell.dataset.date, from: MON[st.m] }); },
        swipe: pager(() => $('.mpage', t), stepMonth)
      });
      return;
    }
    const row = e.target.closest('.sw .row');
    if (row) rowSwipe(e, row, () => { const w = row.parentElement; db.goals = db.goals.filter(g => g.id !== w.dataset.id); save(); collapse(w); });
  });
  t.addEventListener('click', e => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'year') openYear();
    else if (act === 'newEvent') { const td = todayS(), mk = `${st.y}-${pad(st.m + 1)}`; openEventSheet({ date: td.startsWith(mk) ? td : mk + '-01', from: MON[st.m] }); }
    else if (act === 'newGoal') openGoalSheet();
    else if (act === 'goal') {
      if (openRow) return closeOpenRow();
      const g = db.goals.find(x => x.id === a.parentElement.dataset.id); if (!g) return;
      g.done = !g.done; save(); a.classList.toggle('done', g.done);
    } else if (act === 'delGoal') { const w = a.parentElement; openRow = null; db.goals = db.goals.filter(g => g.id !== w.dataset.id); save(); collapse(w); }
  });
}
function stepMonthTo(d) { const x = pd(d); const dir = (x.getFullYear() * 12 + x.getMonth()) > (st.y * 12 + st.m) ? 1 : -1; slide($('.mpage', tabEl('monthly')), dir, stepMonth); }
function openDaily(d) { st.daily = d; goTab('daily', 'fwd'); }

/* ===================== DAILY ===================== */
function stripHTML(d) {
  const s = addD(d, -pd(d).getDay()), td = todayS();
  let h = '';
  for (let i = 0; i < 7; i++) {
    const x = addD(s, i), n = pd(x).getDate();
    h += `<button data-day="${x}" class="${[i === 0 && 'sun', HOL[x] && 'red', x === td && 'today', x === d && 'sel'].filter(Boolean).join(' ')}" aria-label="${fmtLong(x)}"><span class="l">${DOW1[i]}</span><span class="d">${n}</span></button>`;
  }
  return `<div class="wk">${h}</div>`;
}
function eventsHTML(d) {
  const evs = eventsOn(d), hol = HOL[d];
  let h = hol ? `<div class="erow"><span class="t">All-day</span><span class="chip hol">${esc(hol)}</span></div>` : '';
  h += evs.map(e => {
    const multi = e.end > e.start;
    const t = e.allDay || (multi && d !== e.start) ? 'All-day' : e.startTime;
    return `<button class="erow" data-ev="${e.id}"><span class="t">${t}</span><span class="chip ${e.color === 'mint' ? 'mint' : 'cream'}">${esc(e.title)}</span></button>`;
  }).join('');
  return h || '<div class="empty">No events.</div>';
}
function todoRow(t) {
  return `<div class="sw" data-id="${t.id}"><button class="del" data-act="delTodo">Delete</button><div class="row todo${t.done ? ' done' : ''}"><button class="cb" data-act="toggle" aria-label="Done" aria-pressed="${t.done}"><span class="box">${CHECK}</span></button><span class="txt" data-act="edit">${esc(t.text)}</span></div></div>`;
}
const todosOf = d => db.todos.filter(t => t.date === d).sort((a, b) => a.order - b.order);
function todoCount(d) { const ts = todosOf(d); return ts.length ? `${ts.filter(t => t.done).length} / ${ts.length}` : ''; }
function renderDaily(animate) {
  const t = tabEl('daily'), d = st.daily, dd = pd(d);
  const ta = db.diary[d] || '';
  t.innerHTML = `<div class="page">
    <div class="head">
      <button class="pill" data-act="toMonth" aria-label="Back to ${MONL[dd.getMonth()]}">${CHEV}${MON[dd.getMonth()]}</button>
      <h1 class="dtitle">${dd.getDate()} ${DOW3[dd.getDay()]}</h1>
    </div>
    <div class="strip">${stripHTML(d)}</div>
    <div class="dbody">
      <section class="dsec">
        <div class="secthead"><h2>Events</h2><button class="plus" data-act="newEvent" aria-label="New event">${PLUS()}</button></div>
        <div id="d-events">${eventsHTML(d)}</div>
      </section>
      <section class="dsec">
        <div class="secthead"><h2>To-do</h2><span class="meta" id="d-count">${todoCount(d)}</span></div>
        <div id="d-todos">${todosOf(d).map(todoRow).join('')}</div>
        <button class="addrow" data-act="addTodo">${PLUS(20)}Add To-do</button>
      </section>
      <section class="dsec diary" style="margin-top:12px">
        <div class="secthead"><h2>Diary</h2><span class="saved" id="d-saved">Saved</span></div>
        <label><span class="sr">Diary for ${fmtLong(d)}</span><textarea id="d-diary" placeholder="One line for today" rows="3">${esc(ta)}</textarea></label>
      </section>
    </div>
  </div>`;
  autosize($('#d-diary', t));
  if (animate) enter([$('.dtitle', t), $('.dbody', t)], 8, 340);
}
function autosize(ta) { if (!ta) return; ta.style.height = 'auto'; ta.style.height = Math.max(88, ta.scrollHeight) + 'px'; }
function setDaily(d, dir = 0) {
  if (d === st.daily) return;
  const t = tabEl('daily'), oldWeek = addD(st.daily, -pd(st.daily).getDay()), newWeek = addD(d, -pd(d).getDay());
  st.daily = d;
  if (oldWeek !== newWeek && dir) {
    slide($('.strip .wk', t), dir, () => { renderDaily(true); return $('.strip .wk', t); });
  } else renderDaily(true);
}
{
  const t = tabEl('daily');
  let diaryT;
  t.addEventListener('input', e => {
    if (e.target.id !== 'd-diary') return;
    autosize(e.target);
    const d = st.daily, v = e.target.value;
    clearTimeout(diaryT);
    diaryT = setTimeout(() => {
      if (v.trim()) db.diary[d] = v; else delete db.diary[d];
      save();
      const s = $('#d-saved', t); if (s) { s.classList.add('on'); setTimeout(() => s.classList.remove('on'), 1200); }
    }, 400);
  });
  t.addEventListener('pointerdown', e => {
    if (e.target.closest('.strip')) {
      track(e, { swipe: pager(() => $('.strip .wk', t), dir => { st.daily = addD(st.daily, dir * 7); renderDaily(true); return $('.strip .wk', t); }) });
      return;
    }
    const row = e.target.closest('#d-todos .sw .row');
    if (row && !e.target.closest('input')) rowSwipe(e, row, () => delTodo(row.parentElement));
  });
  t.addEventListener('click', e => {
    const day = e.target.closest('[data-day]');
    if (day) { setDaily(day.dataset.day); return; }
    const ev = e.target.closest('[data-ev]');
    if (ev) { openDetail(ev.dataset.ev); return; }
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'toMonth') { const x = pd(st.daily); st.y = x.getFullYear(); st.m = x.getMonth(); goTab('monthly', 'back'); }
    else if (act === 'newEvent') openEventSheet({ date: st.daily, from: 'Daily' });
    else if (act === 'addTodo') addTodoInput();
    else if (act === 'toggle') {
      if (openRow) return closeOpenRow();
      const w = a.closest('.sw'), td = db.todos.find(x => x.id === w.dataset.id); if (!td) return;
      td.done = !td.done; td.updatedAt = Date.now(); save();
      $('.todo', w).classList.toggle('done', td.done); a.setAttribute('aria-pressed', td.done);
      $('#d-count', t).textContent = todoCount(st.daily);
    } else if (act === 'edit') {
      if (openRow) return closeOpenRow();
      editTodo(a.closest('.sw'));
    } else if (act === 'delTodo') { openRow = null; delTodo(a.parentElement); }
  });
}
function delTodo(w) {
  db.todos = db.todos.filter(x => x.id !== w.dataset.id); save();
  collapse(w).then(() => { const c = $('#d-count'); if (c) c.textContent = todoCount(st.daily); });
}
function addTodoInput() {
  const list = $('#d-todos');
  const w = html(`<div class="sw new"><div class="row todo"><span class="cb"><span class="box"></span></span><input class="txt" type="text" enterkeyhint="done" placeholder="To-do" aria-label="New to-do"></div></div>`);
  list.append(w);
  tween(w, [{ opacity: '0', transform: 'translateY(-6px)' }, { opacity: '1', transform: 'none' }], 280);
  const inp = $('input', w); inp.focus();
  let done = false;
  const commit = more => {
    if (done) return; done = true;
    const v = inp.value.trim();
    if (v) {
      const ts = todosOf(st.daily);
      const td = { id: uid(), date: st.daily, text: v, done: false, order: (ts.length ? ts[ts.length - 1].order : 0) + 1, updatedAt: Date.now() };
      db.todos.push(td); save();
      const nw = html(todoRow(td)); w.replaceWith(nw);
      $('#d-count').textContent = todoCount(st.daily);
      if (more) addTodoInput();
    } else w.remove();
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); commit(true); } });
  inp.addEventListener('blur', () => setTimeout(() => commit(false), 0));
}
function editTodo(w) {
  const td = db.todos.find(x => x.id === w.dataset.id); if (!td) return;
  const span = $('.txt', w);
  const inp = html(`<input class="txt" type="text" enterkeyhint="done" aria-label="Edit to-do">`);
  inp.value = td.text; span.replaceWith(inp); inp.focus();
  let done = false;
  const commit = () => {
    if (done) return; done = true;
    const v = inp.value.trim();
    if (!v) { delTodo(w); return; }
    td.text = v; td.updatedAt = Date.now(); save();
    inp.replaceWith(html(`<span class="txt" data-act="edit">${esc(v)}</span>`));
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); inp.blur(); } });
  inp.addEventListener('blur', commit);
}

/* ===================== HABITS ===================== */
const LENL = { 7: '7 DAYS', 14: '14 DAYS', 30: '1 MONTH' };
function habitOrder() {
  const td = todayS();
  const rank = h => (h.start <= td && td <= hEnd(h) ? 0 : h.start > td ? 1 : 2);
  return [...db.habits].sort((a, b) => rank(a) - rank(b) || (rank(a) === 2 ? hEnd(b).localeCompare(hEnd(a)) : a.start.localeCompare(b.start)));
}
function cardHTML(h) {
  const td = todayS(), end = hEnd(h);
  let sq = '', total = 0, got = 0;
  for (let i = 0; i < h.len; i++) {
    const d = addD(h.start, i), on = !!h.checks[d], sch = h.days[dowMon(d)];
    if (sch) { total++; if (on) got++; }
    sq += `<span class="${[on && 'on', d === td && 'now', !sch && 'off'].filter(Boolean).join(' ')}"></span>`;
  }
  const meta = td < h.start ? `Starts ${fmtShort(h.start)}` : td > end ? 'Finished' : `Day ${diffD(h.start, td) + 1}`;
  return `<section class="card" data-h="${h.id}">
    <div class="top">
      <div style="display:flex;align-items:baseline;gap:8px;min-width:0"><h3>${esc(h.name)}</h3><span class="len">${LENL[h.len] || h.len + ' DAYS'}</span></div>
      <div style="display:flex;align-items:baseline;gap:6px"><span class="cnt">${got}<small> / ${total} · ${meta}</small></span><button class="menu" data-act="hmenu" aria-label="Habit options">${DOTS}</button></div>
    </div>
    <div class="sq">${sq}</div>
  </section>`;
}
function weekHTML() {
  const ws = st.hweek, we = addD(ws, 6), td = todayS();
  const hs = habitOrder().filter(h => h.start <= we && hEnd(h) >= ws);
  const head = `<div class="wkhead"><span></span>${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => `<span class="${addD(ws, i) === td ? 'today' : ''}">${l}</span>`).join('')}</div>`;
  if (!hs.length) return head + '<div class="empty">No habits this week.</div>';
  return head + hs.map(h => {
    let dots = '', n = 0, tot = 0;
    for (let i = 0; i < 7; i++) {
      const d = addD(ws, i), sch = hSched(h, d), on = !!h.checks[d];
      if (sch) { tot++; if (on) n++; }
      const cls = ['hd', !sch && 'off', sch && on && 'on', d === td && sch && 'now', sch && d > td && 'future'].filter(Boolean).join(' ');
      dots += sch && d <= td
        ? `<button class="${cls}" data-hd="${d}" aria-label="${esc(h.name)} ${fmtLong(d)}" aria-pressed="${on}"><i></i></button>`
        : `<span class="${cls}"><i></i></span>`;
    }
    return `<div class="hrow" data-h="${h.id}"><span class="nm"><b>${esc(h.name)}</b><small>${n}/${tot}</small></span>${dots}</div>`;
  }).join('');
}
function wkLabel() {
  const a = pd(st.hweek), b = pd(addD(st.hweek, 6));
  return a.getMonth() === b.getMonth() ? `${MON[a.getMonth()]} ${a.getDate()} – ${b.getDate()}` : `${MON[a.getMonth()]} ${a.getDate()} – ${MON[b.getMonth()]} ${b.getDate()}`;
}
function renderHabits() {
  const t = tabEl('habits'), hs = habitOrder();
  t.innerHTML = `<div class="page">
    <div class="head">
      <button class="pill" data-act="toMonth">${CHEV}${MON[st.m]}</button>
      <h1>Habits</h1>
    </div>
    ${hs.length ? `<div class="cards${hs.length > 1 ? ' multi' : ''}">${hs.map(cardHTML).join('')}</div>${hs.length > 1 ? `<div class="dots">${hs.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}`
      : '<div class="empty" style="margin-top:16px;border-top:1px solid var(--line)">Start a 7-day, 14-day or 1-month habit.</div>'}
    <section style="margin-top:20px">
      <div class="secthead" style="border-bottom-width:1px"><h2>This Week</h2>
        <span class="wknav"><button data-act="wk" data-d="-1" aria-label="Previous week">${ARR(-1)}</button><span class="meta" id="h-wk">${wkLabel()}</span><button data-act="wk" data-d="1" aria-label="Next week">${ARR(1)}</button></span>
      </div>
      <div class="wkbody">${weekHTML()}</div>
    </section>
    <button class="btn-line" data-act="newHabit">${PLUS()}New Habit</button>
  </div>`;
  const cards = $('.cards', t);
  if (cards && hs.length > 1) cards.addEventListener('scroll', () => {
    const c = cards.firstElementChild; const i = Math.round(cards.scrollLeft / (c.offsetWidth + 10));
    $$('.dots i', t).forEach((x, j) => x.classList.toggle('on', i === j));
  }, { passive: true });
}
function stepWeek(dir) {
  st.hweek = addD(st.hweek, dir * 7);
  const t = tabEl('habits'); $('#h-wk', t).textContent = wkLabel();
  const b = $('.wkbody', t); b.innerHTML = weekHTML(); return b;
}
{
  const t = tabEl('habits');
  t.addEventListener('pointerdown', e => { if (e.target.closest('.wkbody')) track(e, { swipe: pager(() => $('.wkbody', t), stepWeek) }); });
  t.addEventListener('click', async e => {
    const hd = e.target.closest('[data-hd]');
    if (hd) {
      const row = hd.closest('.hrow'), h = db.habits.find(x => x.id === row.dataset.h); if (!h) return;
      const d = hd.dataset.hd;
      if (h.checks[d]) delete h.checks[d]; else h.checks[d] = true;
      save();
      const on = !!h.checks[d];
      hd.classList.toggle('on', on); hd.setAttribute('aria-pressed', on);
      hd.classList.remove('pop'); void hd.offsetWidth; hd.classList.add('pop');
      let n = 0, tot = 0; for (let i = 0; i < 7; i++) { const x = addD(st.hweek, i); if (hSched(h, x)) { tot++; if (h.checks[x]) n++; } }
      $('small', row).textContent = `${n}/${tot}`;
      const card = $(`.card[data-h="${h.id}"]`, t); if (card) card.replaceWith(html(cardHTML(h)));
      return;
    }
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'toMonth') goTab('monthly', 'back');
    else if (act === 'newHabit') openHabitSheet();
    else if (act === 'wk') slide($('.wkbody', t), Number(a.dataset.d), stepWeek);
    else if (act === 'hmenu') {
      const card = a.closest('.card'), h = db.habits.find(x => x.id === card.dataset.h); if (!h) return;
      if (await confirmBox(root, 'Delete this habit?', `“${h.name}” and its check marks will be removed.`)) {
        db.habits = db.habits.filter(x => x.id !== h.id); save();
        await tween(card, [{ opacity: '1', transform: 'none' }, { opacity: '0', transform: 'scale(.96)' }], 240);
        renderHabits();
      }
    }
  });
}

/* ===================== YEAR (pushed) ===================== */
function yearGrid(y) {
  const td = todayS();
  return MON.map((name, mi) => {
    const first = new Date(y, mi, 1).getDay(), len = new Date(y, mi + 1, 0).getDate();
    let cells = '<span></span>'.repeat(first);
    for (let d = 1; d <= len; d++) {
      const ds = `${y}-${pad(mi + 1)}-${pad(d)}`, col = (first + d - 1) % 7;
      cells += `<span class="${[(col === 0 || HOL[ds]) && 's', ds === td && 't'].filter(Boolean).join(' ')}">${d}</span>`;
    }
    return `<button class="mini" data-m="${mi}" aria-label="${MONL[mi]} ${y}"><span class="mn">${name}</span><span class="md">${cells}</span></button>`;
  }).join('');
}
function openYear() {
  st.year = st.y;
  const el = html(`<div class="screen"><div class="scroller"><div class="page">
    <div class="head"><button class="pill" data-act="back">${CHEV}${MON[st.m]}</button><button class="corner gear" data-act="settings" aria-label="Settings">${GEAR}</button><h1 class="ytitle">${st.year}</h1></div>
    <div class="ygrid">${yearGrid(st.year)}</div>
  </div></div></div>`);
  push(el);
  const step = dir => { st.year += dir; $('.ytitle', el).textContent = st.year; const g = $('.ygrid', el); g.innerHTML = yearGrid(st.year); return g; };
  el.addEventListener('pointerdown', e => { if (e.clientX > 28 && e.target.closest('.ygrid')) track(e, { swipe: pager(() => $('.ygrid', el), step) }); });
  el.addEventListener('click', e => {
    const mm = e.target.closest('[data-m]');
    if (mm) { st.y = st.year; st.m = Number(mm.dataset.m); renderMonthly(); pop(); return; }
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'back') pop();
    if (a.dataset.act === 'settings') openSettings();
  });
}

/* ===================== EVENT DETAIL (pushed) ===================== */
function openDetail(id) {
  const el = html('<div class="screen"><div class="scroller"></div></div>');
  const draw = () => {
    const e = db.events.find(x => x.id === id); if (!e) return false;
    const date = e.end > e.start ? `${fmtLong(e.start)} – ${fmtLong(e.end)}` : fmtLong(e.start);
    const time = e.allDay ? 'All-day' : `${e.startTime} – ${e.endTime}`;
    $('.scroller', el).innerHTML = `<div class="page">
      <div class="head"><button class="pill" data-act="back">${CHEV}Daily</button><h1 class="kr">${esc(e.title)}</h1></div>
      <div class="form">
        <div class="fr"><span class="k">Date</span><span class="v">${date}</span></div>
        <div class="fr"><span class="k">Time</span><span class="v">${time}</span></div>
        <div class="fr"><span class="k">Color</span><span style="width:22px;height:22px;border-radius:999px;background:var(--${e.color === 'mint' ? 'mint' : 'cream'});box-shadow:inset 0 0 0 1px rgba(29,29,29,.35)"></span></div>
        ${e.note ? `<div class="fr top"><span class="k">Note</span><span class="v kr" style="line-height:22px;white-space:pre-wrap">${esc(e.note)}</span></div>` : ''}
      </div>
    </div>`;
    return true;
  };
  draw();
  el.append(html('<div class="foot"><button class="btn line" data-act="del">Delete</button><button class="btn dark" data-act="edit">Edit</button></div>'));
  push(el);
  el.redraw = draw;
  el.addEventListener('click', async ev => {
    const a = ev.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'back') pop();
    else if (a.dataset.act === 'edit') openEventSheet({ id, from: 'Event', onSaved: draw });
    else if (a.dataset.act === 'del') {
      if (await confirmBox(el, 'Delete this event?', "This can't be undone.")) {
        db.events = db.events.filter(x => x.id !== id); save(); refresh(); pop();
      }
    }
  });
}

/* ===================== SHEETS ===================== */
const pickerHTML = (cls, type, val, label) => `<label class="picker ${cls}"><span>${label}</span><input type="${type}" value="${val}"></label>`;

function openEventSheet({ date, id, from = 'Daily', onSaved }) {
  const ex = id ? db.events.find(x => x.id === id) : null;
  const nowH = new Date(); const st0 = `${pad(Math.min(22, nowH.getHours() + 1))}:00`;
  const s = ex ? { ...ex } : { title: '', color: 'cream', allDay: false, start: date, end: date, startTime: st0, endTime: addMin(st0, 60), note: '' };
  s.startTime ||= st0; s.endTime ||= addMin(s.startTime, 60);
  const el = html(`<div class="sheet"><div class="scroller"><div class="page">
    <div class="head"><button class="pill" data-act="close">${CHEV}${esc(from)}</button><h1>${ex ? 'Edit Event' : 'New Event'}</h1></div>
    <div class="form">
      <label class="fr" id="f-title"><span class="k">Title</span><input type="text" id="f-t" placeholder="Event name" value="${esc(s.title)}" enterkeyhint="done"></label>
      <div class="fr"><span class="k">Color</span><div style="display:flex;gap:4px;margin-left:-10px">
        <button class="sw-c" data-c="cream" aria-label="Cream (basic)" aria-pressed="${s.color !== 'mint'}"><span style="background:var(--cream)"></span></button>
        <button class="sw-c" data-c="mint" aria-label="Mint (work)" aria-pressed="${s.color === 'mint'}"><span style="background:var(--mint)"></span></button></div></div>
      <div class="fr"><span class="k">All-day</span><button class="toggle" id="f-ad" aria-label="All-day" aria-pressed="${!!s.allDay}"><span class="tr"><span class="kn"></span></span></button></div>
      <div class="fr"><span class="k">Starts</span>${pickerHTML('', 'date', s.start, fmtLong(s.start)).replace('<input', '<input id="f-sd"')}${pickerHTML('r fade' + (s.allDay ? ' gone' : ''), 'time', s.startTime, s.startTime).replace('<input', '<input id="f-st"')}</div>
      <div class="fr"><span class="k">Ends</span>${pickerHTML('', 'date', s.end, fmtLong(s.end)).replace('<input', '<input id="f-ed"')}${pickerHTML('r fade' + (s.allDay ? ' gone' : ''), 'time', s.endTime, s.endTime).replace('<input', '<input id="f-et"')}</div>
      <label class="fr top"><span class="k">Note</span><textarea id="f-n" placeholder="Note (optional)">${esc(s.note || '')}</textarea></label>
    </div>
  </div></div><div class="foot"><button class="btn dark" data-act="save">Save</button></div></div>`);
  const sh = openSheet(el);
  const q = x => $(x, el);
  const setLbl = (inp, txt) => { inp.previousElementSibling.textContent = txt; };
  const sync = () => {
    q('#f-sd').value = s.start; setLbl(q('#f-sd'), fmtLong(s.start));
    q('#f-ed').value = s.end; setLbl(q('#f-ed'), fmtLong(s.end));
    q('#f-st').value = s.startTime; setLbl(q('#f-st'), s.startTime);
    q('#f-et').value = s.endTime; setLbl(q('#f-et'), s.endTime);
  };
  el.addEventListener('change', e => {
    const v = e.target.value; if (!v && e.target.type !== 'text') { sync(); return; }
    if (e.target.id === 'f-sd') { const len = diffD(s.start, s.end); s.start = v; s.end = addD(v, Math.max(0, len)); }
    else if (e.target.id === 'f-ed') { s.end = v < s.start ? s.start : v; }
    else if (e.target.id === 'f-st') { const [a, b] = [s.startTime, s.endTime].map(t => t.split(':').reduce((h, m) => h * 60 + +m)); s.startTime = v; s.endTime = addMin(v, Math.max(15, b - a)); }
    else if (e.target.id === 'f-et') { s.endTime = v; }
    else return;
    sync();
  });
  el.addEventListener('click', e => {
    const c = e.target.closest('[data-c]');
    if (c) { s.color = c.dataset.c; $$('[data-c]', el).forEach(b => b.setAttribute('aria-pressed', b === c)); return; }
    if (e.target.closest('#f-ad')) { s.allDay = !s.allDay; q('#f-ad').setAttribute('aria-pressed', s.allDay); $$('.picker.fade', el).forEach(p => p.classList.toggle('gone', s.allDay)); return; }
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'close') closeTop(sh);
    if (a.dataset.act === 'save') {
      s.title = q('#f-t').value.trim(); s.note = q('#f-n').value.trim();
      if (!s.title) { const f = q('#f-title'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); q('#f-t').focus(); return; }
      if (!s.allDay && s.start === s.end && s.endTime < s.startTime) s.endTime = s.startTime;
      const t = Date.now();
      const rec = { id: ex ? ex.id : uid(), title: s.title, color: s.color, allDay: !!s.allDay, start: s.start, end: s.end,
        startTime: s.allDay ? null : s.startTime, endTime: s.allDay ? null : s.endTime, note: s.note,
        source: ex?.source || 'app', extUid: ex?.extUid || null, createdAt: ex?.createdAt || t, updatedAt: t };
      if (ex) db.events[db.events.indexOf(ex)] = rec; else db.events.push(rec);
      save(); closeTop(sh); refresh(); onSaved?.();
      if (!ex) toast('Event saved');
    }
  });
  q('#f-t').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.target.blur(); } });
  if (!ex) setTimeout(() => q('#f-t').focus({ preventScroll: true }), D(480));
}

function openGoalSheet() {
  const mk0 = `${st.y}-${pad(st.m + 1)}`; let mk = mk0;
  const lbl = k => { const d = pd(k + '-01'); return `${MONL[d.getMonth()]} ${d.getFullYear()}`; };
  const el = html(`<div class="sheet"><div class="scroller"><div class="page">
    <div class="head"><button class="pill" data-act="close">${CHEV}${MON[st.m]}</button><h1>New Goal</h1></div>
    <div class="form">
      <label class="fr" id="g-row"><span class="k">Goal</span><input type="text" id="g-t" placeholder="e.g. Read 1 book" enterkeyhint="done"></label>
      <div class="fr"><span class="k">Month</span><label class="picker"><span>${lbl(mk)}</span><input type="month" id="g-m" value="${mk}"></label></div>
    </div>
  </div></div><div class="foot"><button class="btn dark" data-act="save">Save</button></div></div>`);
  const sh = openSheet(el);
  $('#g-m', el).addEventListener('change', e => { if (e.target.value) mk = e.target.value; e.target.value = mk; e.target.previousElementSibling.textContent = lbl(mk); });
  const saveIt = () => {
    const v = $('#g-t', el).value.trim();
    if (!v) { const f = $('#g-row', el); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); return; }
    db.goals.push({ id: uid(), month: mk, text: v, done: false }); save(); closeTop(sh); renderMonthly();
    const it = $$('.glist .sw', tabEl('monthly')).pop(); if (it && mk === mk0) enter([it], 6, 360);
  };
  $('#g-t', el).addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); saveIt(); } });
  el.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (!a) return; if (a.dataset.act === 'close') closeTop(sh); if (a.dataset.act === 'save') saveIt(); });
  setTimeout(() => $('#g-t', el).focus({ preventScroll: true }), D(480));
}

function openHabitSheet() {
  const s = { len: 30, days: [true, true, true, true, true, true, true], start: todayS() };
  const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const el = html(`<div class="sheet"><div class="scroller"><div class="page">
    <div class="head"><button class="pill" data-act="close">${CHEV}Habits</button><h1>New Habit</h1></div>
    <div class="form">
      <label class="fr" id="h-row"><span class="k">Name</span><input type="text" id="h-n" placeholder="e.g. Drink 2L of water" enterkeyhint="done"></label>
      <div class="fr col"><span style="font-size:13px;color:var(--ink2)">Duration</span><div class="chips">
        ${[[7, '7 days'], [14, '14 days'], [30, '1 month']].map(([v, l]) => `<button class="chipbtn" data-len="${v}" aria-pressed="${v === s.len}">${l}</button>`).join('')}</div></div>
      <div class="fr col"><span style="font-size:13px;color:var(--ink2)">Repeat on</span><div class="days">
        ${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => `<button class="daybtn" data-day="${i}" aria-label="${names[i]}" aria-pressed="true">${l}</button>`).join('')}</div></div>
      <div class="fr"><span class="k">Start date</span><label class="picker"><span>${fmtLong(s.start)}</span><input type="date" id="h-s" value="${s.start}"></label></div>
    </div>
  </div></div><div class="foot"><button class="btn dark" data-act="save">Save</button></div></div>`);
  const sh = openSheet(el);
  $('#h-s', el).addEventListener('change', e => { if (e.target.value) s.start = e.target.value; e.target.value = s.start; e.target.previousElementSibling.textContent = fmtLong(s.start); });
  el.addEventListener('click', e => {
    const l = e.target.closest('[data-len]');
    if (l) { s.len = Number(l.dataset.len); $$('[data-len]', el).forEach(b => b.setAttribute('aria-pressed', b === l)); return; }
    const d = e.target.closest('[data-day]');
    if (d) { const i = Number(d.dataset.day); s.days[i] = !s.days[i]; if (!s.days.some(Boolean)) s.days[i] = true; d.setAttribute('aria-pressed', s.days[i]); return; }
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'close') closeTop(sh);
    if (a.dataset.act === 'save') {
      const n = $('#h-n', el).value.trim();
      if (!n) { const f = $('#h-row', el); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); return; }
      db.habits.push({ id: uid(), name: n, len: s.len, days: s.days.slice(), start: s.start, checks: {}, createdAt: Date.now() });
      save(); closeTop(sh); st.hweek = monday(s.start <= todayS() ? todayS() : s.start); renderHabits();
      const c = $(`.card[data-h="${db.habits[db.habits.length - 1].id}"]`, tabEl('habits'));
      if (c) { c.scrollIntoView({ inline: 'start', block: 'nearest' }); enter([c], 10, 420); }
    }
  });
  $('#h-n', el).addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.target.blur(); } });
  setTimeout(() => $('#h-n', el).focus({ preventScroll: true }), D(480));
}

function openSettings() {
  const el = html(`<div class="sheet"><div class="scroller"><div class="page">
    <div class="head"><button class="pill" data-act="close">${CHEV}${st.year}</button><h1>Settings</h1></div>
    <div class="form">
      <div class="fr col"><span style="font-size:13px;color:var(--ink2)">Backup</span>
        <div class="chips"><button class="chipbtn" data-act="export">Export backup</button><label class="chipbtn" style="display:inline-flex;align-items:center;cursor:pointer">Import backup<input type="file" id="imp" accept="application/json,.json" hidden></label></div>
        <span class="note" style="padding:0">Your diary is saved on this iPhone only. Export a backup now and then (it goes to Files).</span></div>
      <div class="fr col"><span style="font-size:13px;color:var(--ink2)">iPhone Calendar</span><span class="note" style="padding:0">Coming soon.</span></div>
    </div>
  </div></div></div>`);
  const sh = openSheet(el);
  el.addEventListener('click', async e => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'close') closeTop(sh);
    if (a.dataset.act === 'export') {
      const name = `diary-backup-${todayS()}.json`;
      const blob = new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' });
      const file = new File([blob], name, { type: 'application/json' });
      try {
        if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
      } catch (err) { if (err.name === 'AbortError') return; }
      const u = URL.createObjectURL(blob); const ln = document.createElement('a'); ln.href = u; ln.download = name; document.body.append(ln); ln.click(); ln.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    }
  });
  $('#imp', el).addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data || !Array.isArray(data.events) || !Array.isArray(data.habits)) throw new Error('bad');
      if (await confirmBox(el, 'Replace everything with this backup?', 'What is in the app now will be replaced.', 'Replace')) {
        const b = blank(); for (const k in b) if (!(k in data)) data[k] = b[k];
        db = data; save(); refresh(); toast('Backup restored');
      }
    } catch { toast('That file is not a diary backup'); }
    e.target.value = '';
  });
}

/* ---------- boot ---------- */
const RENDER = { monthly: renderMonthly, daily: () => renderDaily(false), habits: renderHabits };
function refresh() { renderMonthly(); renderDaily(false); renderHabits(); }
refresh();
let lastDay = todayS();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const td = todayS();
  if (td !== lastDay) { if (st.daily === lastDay) st.daily = td; lastDay = td; st.hweek = monday(td); refresh(); }
});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__diary = { db: () => db, st };
})();
