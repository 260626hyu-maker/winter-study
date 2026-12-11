import { TASKS, TASK, STREAMS, PHASE, START_DATE, END_DATE, BUFFER_END, SCHOOL_START, streamTotals } from './data.js';
import { simulate, slotsFor, goalFor, dayType, dayLabel, fitPace, ymd, parse, addDays, diffDays, dow, todayStr, effMin, isBuffer } from './scheduler.js';
import { guide } from './guide.js';
import { load, save, onSave, exportJSON, importJSON, reset, queueSync } from './store.js';

// ───────── 기본 상태
const q = new URLSearchParams(location.search);
const realToday = () => q.get('date') || todayStr();       // ?date=2026-12-12 로 미리보기
let TODAY = realToday();
const PLAN_DAY = () => (TODAY < START_DATE ? START_DATE : TODAY); // 시작 전이면 첫날을 보여줌
let state = load();
let sim = null;
let view = q.get('view') || 'today';
let calSel = null;

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const fmtH = (min) => { min = Math.round(min); const h = Math.floor(min / 60), m = min % 60; return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`; };
const fmtClock = (ms) => { const s = Math.floor(ms / 1000); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':'); };
const fmtDate = (d) => { const x = parse(d); return `${x.getMonth() + 1}월 ${x.getDate()}일 ${WD[x.getDay()]}요일`; };
const md = (d) => { const x = parse(d); return `${x.getMonth() + 1}/${x.getDate()}`; };

const I = {
  today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  prog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  stats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-9-9v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/></svg>',
  set: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.5-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="3"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  redo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z"/><path d="M12 6.5v13"/></svg>',
  min: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14"/></svg>',
};

// ───────── 계산
function studiedOn(d) {
  let m = state.sessions.filter((x) => x.date === d).reduce((a, x) => a + x.min, 0);
  if (state.timer && d === TODAY) m += elapsed() / 60000;
  return m;
}
function studiedBy(d) {
  const out = {};
  for (const x of state.sessions) if (x.date === d) out[x.s] = (out[x.s] || 0) + x.min;
  if (state.timer && d === TODAY) out[state.timer.s] = (out[state.timer.s] || 0) + elapsed() / 60000;
  return out;
}
const elapsed = () => { const t = state.timer; if (!t) return 0; return t.acc + (t.paused ? 0 : Date.now() - t.start); };
const actualOf = (id) => state.sessions.filter((x) => x.task === id).reduce((a, x) => a + x.min, 0);

function recompute() { fitPace(state, PLAN_DAY()); sim = simulate(state, PLAN_DAY()); }

function ensureToday() {
  TODAY = realToday();
  // 데이터 개편으로 사라진 할 일 id 정리 (이전 버전에서 저장된 계획·완료 기록)
  for (const d in state.dayPlans) state.dayPlans[d] = state.dayPlans[d].filter((id) => TASK[id]);
  for (const id in state.done) if (!TASK[id]) delete state.done[id];
  if (state.timer && !TASK[state.timer.task]) state.timer = null;
  if (TODAY >= START_DATE && !state.dayPlans[TODAY]) {
    fitPace({ ...state, dayPlans: {} }, TODAY);
    const s = simulate({ ...state, dayPlans: {} }, TODAY);
    const doneToday = Object.entries(state.done).filter(([, v]) => v.date === TODAY).map(([id]) => id);
    state.dayPlans[TODAY] = [...doneToday, ...(s.plan[TODAY] || []).filter((id) => !doneToday.includes(id))];
    save(state);
  }
  recompute();
}

const todayList = () => (TODAY >= START_DATE ? state.dayPlans[TODAY] || [] : sim.plan[PLAN_DAY()] || []);
const carried = (id) => Object.entries(state.dayPlans).some(([d, ids]) => d < TODAY && ids.includes(id));

function learned(s) {
  let a = 0, e = 0, n = 0;
  for (const [id, v] of Object.entries(state.done)) {
    const t = TASK[id];
    if (!t || t.s !== s || !v.actual) continue;
    a += v.actual; e += t.min; n++;
  }
  return n >= 3 ? { ratio: a / e, n } : null;
}

function streak() {
  let d = TODAY, n = 0;
  if (studiedOn(d) < goalFor(d) * 0.6) d = addDays(d, -1);
  while (d >= START_DATE && studiedOn(d) >= goalFor(d) * 0.6) { n++; d = addDays(d, -1); }
  return n;
}

// ───────── 위젯 요약
function summary() {
  const ids = todayList();
  const tasks = ids.map((id) => { const t = TASK[id]; return { t: fullTitle(t), p: t.pages || '', s: STREAMS[t.s].short, c: STREAMS[t.s].color, done: !!state.done[id], min: effMin(t, state.speed) }; });
  const next = tasks.find((x) => !x.done) || null;
  const tm = state.timer ? { label: fullTitle(TASK[state.timer.task]), s: STREAMS[state.timer.s].short, since: Date.now() - elapsed(), paused: state.timer.paused } : null;
  const tomorrow = (sim.plan[addDays(PLAN_DAY(), 1)] || []).slice(0, 6).map((id) => `${STREAMS[TASK[id].s].short} · ${fullTitle(TASK[id])}`);
  const lastEnd = state.sessions.length ? Math.max(...state.sessions.map((x) => x.end || 0)) : 0;
  return {
    date: TODAY, goal: goalFor(PLAN_DAY()), studied: Math.round(studiedOn(TODAY)), doneCount: tasks.filter((x) => x.done).length,
    total: tasks.length, tasks, next, running: tm, tomorrow, dday: diffDays(TODAY, END_DATE), streak: streak(),
    lastActive: Math.max(lastEnd, state.timer ? Date.now() : 0), updatedAt: Date.now(),
    settings: { morning: state.settings.morning, remind: state.settings.remind, night: state.settings.night },
  };
}
onSave((st) => { if (!st.settings.syncUrl) return; recompute(); queueSync(st, summary()); });

// ───────── 공통 렌더
function taskTitle(t) { return t.part ? `${t.label} (${t.part})` : t.label; }
const bookShort = (b) => b.replace('수학의 바이블', '바이블').replace('자이스토리 고2 영어', '자이 영어');
// 위젯·목록용: 제목 + 교재 쪽 범위
function fullTitle(t) { return t.pages ? `${taskTitle(t)} · ${bookShort(t.book)} ${t.pages}` : taskTitle(t); }

function renderRail() {
  const items = [['today', '오늘', I.today], ['cal', '캘린더', I.cal], ['prog', '진도', I.prog], ['stats', '통계', I.stats]];
  $('#rail').innerHTML = `<div class="logo">冬</div><div class="pill" id="pill"></div>
    ${items.map(([k, n, ic]) => `<button data-nav="${k}" class="${view === k ? 'on' : ''}">${ic}<span>${n}</span></button>`).join('')}
    <div class="spacer"></div>
    <button data-nav="set" class="${view === 'set' ? 'on' : ''}">${I.set}<span>설정</span></button>`;
  movePill(false);
}
function movePill(anim = true) {
  const pill = $('#pill'), btn = $(`#rail [data-nav="${view}"]`);
  if (!pill || !btn) return;
  pill.style.left = '0px'; pill.style.top = '0px';
  if (!anim) pill.style.transition = 'none';
  pill.style.transform = `translate(${btn.offsetLeft}px, ${btn.offsetTop}px)`;
  if (!anim) requestAnimationFrame(() => (pill.style.transition = ''));
}

function setAurora(s) {
  const c = s ? STREAMS[s] : null;
  const r = document.documentElement.style;
  r.setProperty('--a1', c ? c.glow : '#3B4CFF');
  r.setProperty('--a2', c ? c.color : '#8B5CF6');
  r.setProperty('--a3', c ? c.glow : '#0EA5E9');
}

function render() {
  recompute();
  renderRail();
  $('#app').classList.toggle('no-side', view !== 'today');
  const main = $('#main');
  main.innerHTML = `<div class="view">${({ today: vToday, cal: vCal, prog: vProg, stats: vStats, set: vSet })[view]()}</div>`;
  if (view === 'today') renderSide();
  setAurora(state.timer?.s);
}

// ───────── 오늘
function ringSVG(pct, size = 240) {
  const r = 104, c = 2 * Math.PI * r;
  return `<svg class="ring" viewBox="0 0 240 240" style="width:${size}px;height:${size}px"><circle class="bg" cx="120" cy="120" r="${r}"/>
    <circle class="fg" cx="120" cy="120" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, pct))}"/></svg>`;
}

function vToday() {
  const day = PLAN_DAY();
  const ids = todayList();
  const preview = TODAY < START_DATE;
  const dd = diffDays(day, END_DATE);
  const buf = isBuffer(day);
  const groups = {};
  for (const id of ids) { const s = TASK[id].s; (groups[s] ||= []).push(id); }
  const order = [...new Set([...slotsFor(day).map(([s]) => s), ...Object.keys(groups)])].filter((s) => groups[s]);
  const goal = goalFor(day), st = studiedOn(TODAY);

  const head = `<div class="head"><div>
      <h1>${preview ? '내일부터 시작' : fmtDate(day)}</h1>
      <div class="sub">${preview ? `<span>${fmtDate(day)} 계획 미리보기</span>` : ''}
        <span class="chip">${dayLabel(day)}</span>
        ${buf ? '<span class="chip dday">여유 기간 · 개학 ' + md(SCHOOL_START) + '</span>' : `<span class="chip dday">목표일 ${md(END_DATE)}까지 D-${dd}</span>`}
      </div></div>
      <div style="display:flex;gap:8px">
        ${preview ? '' : `<button class="btn" data-act="pull">${I.plus}할 일 더 가져오기</button><button class="btn ghost" data-act="replan" title="오늘 다시 짜기">${I.redo}다시 짜기</button>`}
      </div></div>`;

  const mobile = `<div class="mobile-side glass panel" style="border-radius:var(--r-xl)"><div class="ring-wrap">${ringSVG(st / goal, 150)}<div class="ring-center"><div><div class="big num" data-live="studied">${fmtH(st)}</div><div class="of">/ ${fmtH(goal)}</div></div></div></div>
    <div>${nowCard()}</div></div>`;

  if (!ids.length) {
    return head + mobile + `<div class="empty glass"><b>${buf ? '여유 기간이야 🌿' : '오늘 계획이 비어 있어'}</b>${buf ? '밀린 게 없으면 쉬어도 되고, 「할 일 더 가져오기」로 다음 걸 당겨 와도 돼.' : '「할 일 더 가져오기」로 다음 할 일을 당겨 올 수 있어.'}</div>`;
  }
  const body = order.map((s) => {
    const S = STREAMS[s];
    const mins = groups[s].reduce((a, id) => a + effMin(TASK[id], state.speed), 0);
    return `<section class="slot" style="--c:${S.color}"><div class="slot-h"><span class="dot"></span>${S.name}<span class="bar"></span><span class="num">${fmtH(mins)}</span></div>
      <div class="cards">${groups[s].map(cardHTML).join('')}</div></section>`;
  }).join('');
  return head + mobile + body;
}

function cardHTML(id) {
  const t = TASK[id], S = STREAMS[t.s];
  const done = !!state.done[id];
  const running = state.timer?.task === id;
  const act = actualOf(id);
  const est = effMin(t, state.speed);
  const meta = `<span class="ph">${PHASE[t.phase] || ''}</span><span>${esc(t.book)}</span>`;
  const m = done ? `완료 · ${state.done[id].actual ? fmtH(state.done[id].actual) : '시간 기록 없음'}` : running ? `<span data-live="card">${fmtClock(elapsed())}</span> / 예상 ${fmtH(est)}` : act ? `${fmtH(act)} 했음 · 예상 ${fmtH(est)}` : `예상 ${fmtH(est)}`;
  return `<article class="card glass ${done ? 'done' : ''} ${running ? 'running' : ''} ${!done && carried(id) ? 'carried' : ''}" style="--c:${S.color}" data-id="${id}">
    <div><div class="meta">${meta}</div><div class="t">${esc(t.label)}${t.part ? `<small>${t.part}</small>` : ''}</div><button class="pg num" data-act="guide">${I.book}${t.pages ? `${t.pages}<em>학습 계획</em>` : '학습 계획'}</button><div class="m num">${m}</div></div>
    <div class="acts">
      ${done ? '' : `<button class="ic play" data-act="play" aria-label="타이머">${running ? I.pause : I.play}</button>`}
      <button class="ic check" data-act="check" aria-label="완료">${I.check}</button>
    </div></article>`;
}

function nowCard() {
  if (state.timer) {
    const t = TASK[state.timer.task], S = STREAMS[t.s];
    return `<div class="now" style="--c:${S.color}"><div class="lbl">${state.timer.paused ? '일시정지' : '지금 공부 중'} · ${S.name}</div><div class="nm">${esc(fullTitle(t))}</div>
      <div class="tm num" data-live="now">${fmtClock(elapsed())}</div>
      <div class="row"><button class="btn primary" data-act="openfocus">집중 모드</button><button class="btn" data-act="toggle">${state.timer.paused ? I.play + '계속' : I.pause + '멈춤'}</button></div></div>`;
  }
  const next = todayList().find((id) => !state.done[id]);
  if (!next) return `<div class="now"><div class="lbl">오늘 할 일</div><div class="nm">다 끝났어! 🎉</div></div>`;
  const t = TASK[next], S = STREAMS[t.s];
  return `<div class="now" style="--c:${S.color}"><div class="lbl">다음 할 일 · ${S.name}</div><div class="nm">${esc(fullTitle(t))}</div>
    <div class="row"><button class="btn primary" data-act="play" data-id="${next}" ${TODAY < START_DATE ? 'disabled' : ''}>${I.play}시작</button></div></div>`;
}

function renderSide() {
  const day = PLAN_DAY(), goal = goalFor(day), st = studiedOn(TODAY);
  const ids = todayList(), dn = ids.filter((id) => state.done[id]).length;
  const left = ids.filter((id) => !state.done[id]).reduce((a, id) => a + effMin(TASK[id], state.speed), 0);
  // 이번 주 (월~일)
  const w = (dow(TODAY) + 6) % 7, mon = addDays(TODAY, -w);
  const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const vals = days.map(studiedOn), mx = Math.max(60, ...vals, ...days.map(goalFor));
  $('#side').innerHTML = `
    <div class="panel glass"><h3>오늘 순공</h3>
      <div class="ring-wrap">${ringSVG(st / goal)}<div class="ring-center"><div>
        <div class="big num" data-live="studied">${fmtH(st)}</div><div class="of">목표 ${fmtH(goal)}</div>
        <div class="pct num" data-live="pct">${Math.round((st / goal) * 100)}%</div></div></div></div>
      <div class="kv"><div><b class="num">${dn}/${ids.length}</b><span>완료</span></div><div><b class="num">${fmtH(left)}</b><span>남은 계획</span></div><div><b class="num">${streak()}일</b><span>연속 달성</span></div></div>
    </div>
    ${nowCard()}
    <div class="panel glass"><h3>이번 주</h3><div class="week">${days.map((d, i) => `<div class="col ${d === TODAY ? 'today' : ''}"><div class="b" style="height:${(vals[i] / mx) * 100}%"></div><span>${WD[(i + 1) % 7]}</span></div>`).join('')}</div></div>`;
}

// ───────── 타이머
function startTimer(id) {
  if (TODAY < START_DATE) return toast('공부는 12/12부터 기록돼');
  if (state.timer && state.timer.task === id) { openFocus(id); return; }
  if (state.timer) stopTimer(false);
  const t = TASK[id];
  state.timer = { task: id, s: t.s, start: Date.now(), acc: 0, paused: false };
  save(state);
  render();
  openFocus(id);
}
function toggleTimer() {
  const t = state.timer; if (!t) return;
  if (t.paused) { t.start = Date.now(); t.paused = false; } else { t.acc += Date.now() - t.start; t.paused = true; }
  save(state); render(); syncFocus();
}
function stopTimer(doRender = true) {
  const t = state.timer; if (!t) return 0;
  const min = Math.round(elapsed() / 60000);
  if (min >= 1) state.sessions.push({ date: TODAY, s: t.s, task: t.task, min, end: Date.now() });
  state.timer = null;
  save(state);
  if (doRender) render();
  return min;
}
function completeTask(id, actual, fromEl) {
  state.done[id] = { date: TODAY, actual: actual || null };
  if (!state.dayPlans[TODAY]?.includes(id) && TODAY >= START_DATE) state.dayPlans[TODAY] = [...(state.dayPlans[TODAY] || []), id];
  save(state);
  if (fromEl) burst(fromEl, STREAMS[TASK[id].s].color);
  render();
  const left = todayList().filter((x) => !state.done[x]).length;
  toast(left ? `완료! 남은 할 일 ${left}개` : '오늘 계획 끝! 🎉');
}

// 집중 모드 — 카드에서 화면 전체로 모핑
let focusOpen = null;
function openFocus(id) {
  const t = TASK[id], S = STREAMS[t.s];
  const card = $(`.card[data-id="${id}"]`);
  const from = card ? card.getBoundingClientRect() : { left: innerWidth / 2 - 150, top: innerHeight / 2 - 60, width: 300, height: 120 };
  const layer = $('#layer');
  layer.innerHTML = `<div class="focus" style="--c:${S.color};--c2:${S.glow}"><div class="shell"></div>
    <div class="inner"><div class="sub">${S.name} · ${PHASE[t.phase] || ''} · ${esc(t.book)}</div><div class="title">${esc(taskTitle(t))}</div>${t.pages ? `<div class="fpg num">${esc(t.book)} <b>${t.pages}</b></div>` : ''}
      <div class="clock num" data-live="focus">${fmtClock(elapsed())}</div><div class="est">예상 ${fmtH(effMin(t, state.speed))}</div>
      <div class="prog"><i data-live="fprog"></i></div>
      <div class="row"><button class="btn" data-act="ftoggle"></button><button class="btn primary" data-act="fdone">${I.check}완료</button><button class="btn" data-act="guide" data-id="${id}">${I.book}학습 계획</button><button class="btn ghost" data-act="fclose">닫기</button></div>
      <div class="est" style="margin-top:14px;opacity:.7">닫아도 타이머는 계속 돌아가</div></div></div>`;
  const f = $('.focus', layer), shell = $('.shell', f);
  const to = { left: 0, top: 0, width: innerWidth, height: innerHeight };
  const kf = (r, rad) => ({ left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: rad });
  Object.assign(shell.style, kf(to, '0px'));
  shell.animate([kf(from, '22px'), kf(to, '0px')], { duration: 560, easing: 'cubic-bezier(.2,.8,.2,1)' });
  requestAnimationFrame(() => f.classList.add('open'));
  focusOpen = { id, from };
  syncFocus();
}
function closeFocus() {
  const f = $('#layer .focus'); if (!f) return;
  const shell = $('.shell', f);
  const card = focusOpen && $(`.card[data-id="${focusOpen.id}"]`);
  const r = card ? card.getBoundingClientRect() : focusOpen.from;
  f.classList.remove('open');
  f.style.pointerEvents = 'none';
  const kf = (x, rad) => ({ left: x.left + 'px', top: x.top + 'px', width: x.width + 'px', height: x.height + 'px', borderRadius: rad });
  shell.animate([kf({ left: 0, top: 0, width: innerWidth, height: innerHeight }, '0px'), kf(r, '22px')], { duration: 460, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
  f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 460, easing: 'ease-in', fill: 'forwards' });
  setTimeout(() => { if ($('#layer .focus') === f) $('#layer').innerHTML = ''; }, 480);
  focusOpen = null;
}
function syncFocus() {
  const f = $('#layer .focus'); if (!f) return;
  const b = $('[data-act="ftoggle"]', f);
  if (b) b.innerHTML = state.timer?.paused ? `${I.play}계속` : `${I.pause}멈춤`;
  f.classList.toggle('paused', !!state.timer?.paused);
}

// ───────── 시트: 걸린 시간 입력
// 학습 계획 시트 — 범위, 공부 순서, 끝나는 기준
function openGuide(id) {
  const t = TASK[id], S = STREAMS[t.s], g = guide(t);
  const el = document.createElement('div');
  el.className = 'scrim guide-scrim';
  el.innerHTML = `<div class="sheet glass guide" style="--c:${S.color}">
    <div class="gmeta"><span class="ph">${PHASE[t.phase] || ''}</span>${S.name} · ${esc(t.book)}</div>
    <h2>${esc(taskTitle(t))}</h2>
    ${t.pages ? `<div class="grange num">${I.book}<b>${t.pages}</b><span>예상 ${fmtH(effMin(t, state.speed))}</span></div>` : `<div class="grange"><span>예상 ${fmtH(effMin(t, state.speed))}</span></div>`}
    ${g.goal ? `<div class="ggoal">${esc(g.goal)}</div>` : ''}
    <ol class="gsteps">${g.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
    ${g.done ? `<div class="gdone">${I.check}<span>${esc(g.done)}</span></div>` : ''}
    <div class="row"><button class="btn primary" data-g="close">확인</button></div></div>`;
  document.body.appendChild(el);
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-g="close"]')) el.remove(); });
}

function askMinutes(id, el) {
  const t = TASK[id], est = effMin(t, state.speed);
  let v = est;
  const layer = $('#layer');
  layer.innerHTML = `<div class="scrim"><div class="sheet glass"><h2>${esc(fullTitle(t))}</h2><p>타이머 없이 끝냈네. 몇 분 걸렸는지 적어 두면 다음 계획 속도에 반영돼.</p>
    <div class="stepper"><button class="ic" data-v="-5">${I.min}</button><div class="v num"><span id="mv">${v}</span><small>분</small></div><button class="ic" data-v="5">${I.plus}</button></div>
    <div class="quick">${[0.5, 0.75, 1, 1.25, 1.5].map((k) => `<button class="chip" data-set="${Math.round(est * k)}">${Math.round(est * k)}분</button>`).join('')}</div>
    <div class="row"><button class="btn ghost" data-sheet="skip">기록 없이 완료</button><button class="btn primary" data-sheet="ok">완료</button></div></div></div>`;
  const sc = $('.scrim', layer);
  sc.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (e.target === sc) { layer.innerHTML = ''; return; }
    if (!b) return;
    if (b.dataset.v) v = Math.max(1, v + Number(b.dataset.v));
    if (b.dataset.set) v = Number(b.dataset.set);
    $('#mv').textContent = v;
    if (b.dataset.sheet) {
      layer.innerHTML = '';
      if (b.dataset.sheet === 'ok') { state.sessions.push({ date: TODAY, s: t.s, task: id, min: v, end: Date.now(), manual: true }); completeTask(id, v, el); }
      else completeTask(id, null, el);
    }
  });
}

// ───────── 캘린더
function vCal() {
  const months = [[2026, 11], [2027, 0], [2027, 1], [2027, 2]];
  const sel = calSel || PLAN_DAY();
  const cell = (d) => {
    const inRange = d >= START_DATE && d <= BUFFER_END;
    if (!inRange) return `<div class="day out">${parse(d).getDate()}</div>`;
    const past = d < TODAY;
    const planned = (d === TODAY ? todayList() : sim.plan[d] || []).reduce((a, id) => a + effMin(TASK[id], state.speed), 0);
    const st = studiedOn(d);
    const val = past || d === TODAY ? st : planned;
    const heat = past ? Math.min(1, st / goalFor(d)) : 0;
    const free = !planned && d > END_DATE;
    const cls = ['day', d === TODAY ? 'today' : '', d === sel ? 'sel' : '', free ? 'free' : '', d === END_DATE ? 'end' : ''].join(' ');
    return `<button class="${cls}" data-day="${d}"><span class="heat" style="opacity:${heat * 0.55}"></span>${parse(d).getDate()}<i>${free ? '여유' : val ? (val / 60).toFixed(1) + 'h' : ''}</i></button>`;
  };
  const grid = months.map(([y, m]) => {
    const first = new Date(y, m, 1), n = new Date(y, m + 1, 0).getDate();
    const blanks = Array.from({ length: first.getDay() }, () => '<div></div>').join('');
    const days = Array.from({ length: n }, (_, i) => cell(ymd(new Date(y, m, i + 1)))).join('');
    return `<div class="month glass"><h4>${y}년 ${m + 1}월</h4><div class="mgrid">${WD.map((w) => `<div class="wd">${w}</div>`).join('')}${blanks}${days}</div></div>`;
  }).join('');
  return `<div class="head"><div><h1>캘린더</h1><div class="sub"><span class="chip">${md(START_DATE)} 시작</span><span class="chip dday">목표일 ${md(END_DATE)}</span><span class="chip">여유 ${addDays(END_DATE, 1) === BUFFER_END ? md(BUFFER_END) : `${md(addDays(END_DATE, 1))}~${md(BUFFER_END)}`}</span></div></div></div>
    <div class="months">${grid}</div>${dayList(sel)}`;
}
function dayList(d) {
  const past = d < TODAY;
  const ids = past ? Object.entries(state.done).filter(([, v]) => v.date === d).map(([id]) => id) : d === TODAY ? todayList() : sim.plan[d] || [];
  const title = `${fmtDate(d)} · ${past ? '한 것' : '계획'}${past ? ` · 순공 ${fmtH(studiedOn(d))}` : ` · ${dayLabel(d)}`}`;
  if (!ids.length) return `<div class="daylist glass"><h3 style="margin-bottom:6px">${title}</h3><div style="color:var(--ink-2);font-size:14px;padding:8px 6px">${d > END_DATE ? '여유 기간 — 밀린 게 있으면 여기로 옮겨져.' : '기록 없음'}</div></div>`;
  return `<div class="daylist glass"><h3 style="margin-bottom:6px">${title}</h3>${ids.map((id) => { const t = TASK[id], S = STREAMS[t.s];
    return `<div class="li" style="--c:${S.color}"><span class="d"></span><span class="x"><b>${S.short}</b> · ${esc(fullTitle(t))} <span style="color:var(--ink-3)">${PHASE[t.phase] || ''}</span></span><span class="mm num">${state.done[id] ? '✓ ' : ''}${fmtH(effMin(t, state.speed))}</span></div>`; }).join('')}</div>`;
}

// ───────── 진도
function vProg() {
  const totals = streamTotals();
  const fin = Object.values(sim.finish).sort().pop() || END_DATE;
  const slack = diffDays(fin, END_DATE);
  const cards = Object.entries(STREAMS).map(([s, S]) => {
    const all = TASKS.filter((t) => t.s === s);
    const doneMin = all.filter((t) => state.done[t.id]).reduce((a, t) => a + t.min, 0);
    const pct = doneMin / totals[s];
    const f = sim.finish[s] || END_DATE;
    const late = f > END_DATE;
    const sp = state.speed[s] ?? 1;
    const L = learned(s);
    const hint = L && Math.abs(L.ratio - sp) > 0.07 ? `<div class="hint">실측 ${L.n}개: 예상의 ${Math.round(L.ratio * 100)}% 속도 <button data-apply="${s}" data-r="${L.ratio.toFixed(2)}">적용</button></div>` : '';
    return `<div class="stream glass" style="--c:${S.color}"><div class="top"><span class="nm">${S.name}</span><span class="pc num">${Math.round(pct * 100)}%</span></div>
      <div class="track"><i style="width:${pct * 100}%"></i></div>
      <div class="info"><span class="num">${fmtH(doneMin)} / ${fmtH(totals[s])} · ${all.filter((t) => state.done[t.id]).length}/${all.length}개</span>
        <span class="${late ? 'late' : 'ok'}">예상 완료 ${md(f)}${late ? ` (${diffDays(END_DATE, f)}일 밀림)` : ''}</span></div>
      <div class="speed"><span>속도 보정</span><input type="range" min="0.5" max="1.5" step="0.05" value="${sp}" data-speed="${s}"><span class="sv num">×${sp.toFixed(2)}</span></div>${hint}</div>`;
  }).join('');
  return `<div class="head"><div><h1>진도</h1><div class="sub">
      <span class="chip ${slack >= 0 ? '' : 'dday'}">${slack >= 0 ? `전체 예상 완료 ${md(fin)} · 목표일보다 ${slack}일 여유` : `전체 예상 완료 ${md(fin)} · 목표일보다 ${-slack}일 밀림`}</span>
      <span class="chip">여유 ${addDays(END_DATE, 1) === BUFFER_END ? md(BUFFER_END) : `${md(addDays(END_DATE, 1))}~${md(BUFFER_END)}`} 별도</span></div></div></div>
    <div class="streams">${cards}</div>
    <p style="color:var(--ink-3);font-size:13px;margin-top:16px;line-height:1.6">속도 보정 ×0.8 = 예상보다 20% 빨리 끝내는 편. 타이머로 3개 이상 끝내면 실측 속도를 제안해 줘.</p>`;
}

// ───────── 통계
function vStats() {
  const days = Array.from({ length: 14 }, (_, i) => addDays(TODAY, i - 13));
  const by = days.map(studiedBy);
  const mx = Math.max(60, ...by.map((o) => Object.values(o).reduce((a, b) => a + b, 0)));
  const bars = days.map((d, i) => {
    const o = by[i], tot = Object.values(o).reduce((a, b) => a + b, 0);
    return `<div class="col"><div class="stk" style="height:${(tot / mx) * 100}%">${Object.entries(o).map(([s, m]) => `<i style="height:${(m / (tot || 1)) * 100}%;background:${STREAMS[s].color}"></i>`).join('')}</div><span>${md(d)}</span></div>`;
  }).join('');
  const totBy = {};
  for (const x of state.sessions) totBy[x.s] = (totBy[x.s] || 0) + x.min;
  const all = Object.values(totBy).reduce((a, b) => a + b, 0);
  const dist = Object.entries(STREAMS).map(([s, S]) => `<div class="li" style="--c:${S.color}"><span style="width:56px">${S.short}</span><span class="tr"><i style="width:${all ? ((totBy[s] || 0) / all) * 100 : 0}%"></i></span><span class="num" style="width:56px;text-align:right">${fmtH(totBy[s] || 0)}</span></div>`).join('');
  // 잔디
  const g0 = addDays(START_DATE, -dow(START_DATE));
  const n = diffDays(g0, BUFFER_END) + 1;
  const grass = Array.from({ length: n }, (_, i) => { const d = addDays(g0, i); if (d < START_DATE || d > BUFFER_END) return '<i style="opacity:.2"></i>'; const p = d <= TODAY ? Math.min(1, studiedOn(d) / goalFor(d)) : 0;
    return `<i title="${d}" style="background:${p ? `rgba(74,222,155,${0.15 + p * 0.85})` : 'rgba(255,255,255,.05)'};${d === TODAY ? 'outline:2px solid var(--accent)' : ''}"></i>`; }).join('');
  return `<div class="head"><div><h1>통계</h1><div class="sub"><span class="chip">전체 순공 ${fmtH(all)}</span><span class="chip">연속 달성 ${streak()}일</span></div></div></div>
    <div class="statgrid"><div class="panel glass"><h3>최근 14일</h3><div class="bars">${bars}</div>
      <div class="legend">${Object.entries(STREAMS).map(([, S]) => `<span><b style="background:${S.color}"></b>${S.short}</span>`).join('')}</div></div>
      <div class="panel glass dist"><h3>과목별 누적</h3>${dist}</div></div>
    <div class="panel glass" style="margin-top:14px"><h3>잔디 · 목표 대비 달성률 (60% 이상이면 연속 달성)</h3><div class="grass">${grass}</div></div>`;
}

// ───────── 설정
function vSet() {
  const s = state.settings;
  return `<div class="head"><div><h1>설정</h1><div class="sub"><span class="chip">위젯 · 알림 · 백업</span></div></div></div>
  <div class="form">
    <div class="field glass"><label>위젯 동기화 주소 (Apps Script 웹 앱 URL)</label><input type="url" data-set="syncUrl" value="${esc(s.syncUrl)}" placeholder="https://script.google.com/macros/s/…/exec">
      <div class="note">Apps Script를 배포한 뒤 주소를 붙여 넣으면 할 일이 바뀔 때마다 위젯으로 보내.</div></div>
    <div class="field glass"><label>동기화 비밀 키</label><div class="row"><input type="text" data-set="token" value="${esc(s.token)}" style="flex:1"><button class="btn" data-act="gentoken">새로 만들기</button></div>
      <div class="note">Apps Script와 Scriptable에 같은 키를 넣어야 해.</div></div>
    <div class="field glass"><label>알림 시간 (Scriptable이 읽어 감)</label><div class="row">
      <div style="flex:1"><div class="note" style="margin:0 0 6px">아침 요약</div><input type="time" data-set="morning" value="${s.morning}"></div>
      <div style="flex:1"><div class="note" style="margin:0 0 6px">진도 리마인드</div><input type="time" data-set="remind" value="${s.remind}"></div>
      <div style="flex:1"><div class="note" style="margin:0 0 6px">밤 마감</div><input type="time" data-set="night" value="${s.night}"></div></div></div>
    <div class="field glass"><label>백업</label><div class="row"><button class="btn" data-act="export">내보내기 (.json)</button><label class="btn" style="margin:0">가져오기<input type="file" accept=".json,application/json" data-act="import" hidden></label><button class="btn ghost" data-act="sync">지금 위젯 동기화</button></div>
      <div class="note">기록은 이 아이패드 Safari에 저장돼. 가끔 내보내기로 백업해 둬.</div></div>
    <div class="field glass"><label>홈 화면에 설치</label><div class="note" style="margin:0">Safari에서 공유 버튼 → <b>홈 화면에 추가</b>. 그러면 주소창 없이 전체 화면 앱으로 열려.</div></div>
    <div class="field glass"><label>초기화</label><button class="btn" data-act="reset" style="color:var(--bad)">모든 기록 지우기</button></div>
  </div>`;
}

// ───────── 이벤트
document.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-nav]');
  if (nav) {
    if (nav.dataset.nav === view) return;
    view = nav.dataset.nav;
    $$('#rail button').forEach((b) => b.classList.toggle('on', b === nav));
    movePill();
    setTimeout(render, 90);
    return;
  }
  const day = e.target.closest('[data-day]');
  if (day) { calSel = day.dataset.day; render(); return; }
  const ap = e.target.closest('[data-apply]');
  if (ap) { state.speed[ap.dataset.apply] = Number(ap.dataset.r); save(state); render(); toast('실측 속도를 적용했어'); return; }

  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  const id = b.dataset.id || b.closest('[data-id]')?.dataset.id;
  switch (act) {
    case 'play':
      if (state.timer?.task === id) { toggleTimer(); } else startTimer(id);
      break;
    case 'check': {
      if (state.done[id]) {
        delete state.done[id];
        state.sessions = state.sessions.filter((x) => !(x.task === id && x.manual));
        save(state); render(); toast('완료를 취소했어');
      } else if (TODAY < START_DATE) toast('12/12부터 체크할 수 있어');
      else if (state.timer?.task === id) { stopTimer(false); completeTask(id, actualOf(id), b); }
      else if (actualOf(id) > 0) completeTask(id, actualOf(id), b);
      else askMinutes(id, b);
      break;
    }
    case 'guide': openGuide(id); break;
    case 'toggle': toggleTimer(); break;
    case 'openfocus': openFocus(state.timer.task); break;
    case 'ftoggle': toggleTimer(); break;
    case 'fdone': { const tid = state.timer?.task; if (!tid) return closeFocus(); stopTimer(false); closeFocus(); completeTask(tid, actualOf(tid)); break; }
    case 'fclose': closeFocus(); break;
    case 'pull': {
      const tomorrow = Object.keys(sim.plan).filter((d) => d > TODAY).sort()[0];
      const nid = tomorrow && sim.plan[tomorrow][0];
      if (!nid) return toast('당겨 올 할 일이 없어');
      state.dayPlans[TODAY] = [...todayList(), nid];
      save(state); render(); toast(`${STREAMS[TASK[nid].s].short} · ${fullTitle(TASK[nid])} 추가`);
      break;
    }
    case 'replan': {
      if (!confirm('오늘 남은 할 일을 다시 짤까? (끝낸 건 그대로 둬)')) return;
      delete state.dayPlans[TODAY]; ensureToday(); render(); toast('오늘 계획을 다시 짰어');
      break;
    }
    case 'gentoken': {
      const tok = Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(16).padStart(2, '0')).join('');
      state.settings.token = tok; save(state); render(); break;
    }
    case 'export': {
      const blob = new Blob([exportJSON(state)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `겨울공부_백업_${TODAY}.json`; a.click();
      break;
    }
    case 'sync': queueSync(state, summary()); toast(state.settings.syncUrl ? '위젯으로 보냈어' : '동기화 주소부터 넣어 줘'); break;
    case 'reset':
      if (confirm('기록을 전부 지울까? 되돌릴 수 없어.') && confirm('정말로? 백업 안 했으면 취소해.')) { state = reset(); ensureToday(); render(); }
      break;
  }
});
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

document.addEventListener('input', (e) => {
  const sp = e.target.dataset.speed;
  if (sp) { state.speed[sp] = Number(e.target.value); e.target.nextElementSibling.textContent = '×' + Number(e.target.value).toFixed(2); }
});
document.addEventListener('change', (e) => {
  if (e.target.dataset.speed) { save(state); render(); }
  const k = e.target.dataset.set;
  if (k && e.target.tagName === 'INPUT') { state.settings[k] = e.target.value.trim(); save(state); toast('저장했어'); }
  if (e.target.dataset.act === 'import' && e.target.files[0]) {
    e.target.files[0].text().then((txt) => { try { state = importJSON(txt); save(state); ensureToday(); render(); toast('백업을 불러왔어'); } catch (err) { toast('불러오기 실패: ' + err.message); } });
  }
});

// ───────── 효과
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast glass'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2700);
}
function burst(el, color) {
  const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let i = 0; i < 14; i++) {
    const p = document.createElement('i');
    p.className = 'burst';
    p.style.cssText = `left:${cx}px;top:${cy}px;background:${color};box-shadow:0 0 10px ${color}`;
    document.body.appendChild(p);
    const a = (Math.PI * 2 * i) / 14, d = 40 + Math.random() * 40;
    p.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(.2)`, opacity: 0 }],
      { duration: 650 + Math.random() * 250, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => p.remove();
  }
}

// ───────── 1초마다 살아 있는 숫자만 갱신
setInterval(() => {
  if (realToday() !== TODAY) { ensureToday(); render(); return; }
  if (!state.timer) return;
  const el = elapsed();
  $$('[data-live="now"],[data-live="card"],[data-live="focus"]').forEach((x) => (x.textContent = fmtClock(el)));
  const st = studiedOn(TODAY), g = goalFor(PLAN_DAY());
  $$('[data-live="studied"]').forEach((x) => (x.textContent = fmtH(st)));
  $$('[data-live="pct"]').forEach((x) => (x.textContent = Math.round((st / g) * 100) + '%'));
  const fp = $('[data-live="fprog"]');
  if (fp) fp.style.width = Math.min(100, (el / 60000 / effMin(TASK[state.timer.task], state.speed)) * 100) + '%';
}, 1000);
// 1분마다 링·위젯 갱신
setInterval(() => { if (state.timer && view === 'today' && !$('#layer .focus')) renderSide(); }, 60000);
setInterval(() => queueSync(state, summary()), 5 * 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { state = load(); ensureToday(); render(); } });
addEventListener('resize', () => movePill(false));

// ───────── 시작
ensureToday();
render();
if (state.timer && view === 'today') openFocus(state.timer.task);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
window.__app = { get state() { return state; }, sim: () => sim, summary };
