// 날짜별 시간 틀 + 자동 배정 시뮬레이션
import { TASKS, TASK, VACATION_START, SHORT_WEEK, END_DATE, BUFFER_END } from './data.js';

// ── 날짜 유틸 (로컬 'YYYY-MM-DD')
export const pad = (n) => String(n).padStart(2, '0');
export const ymd = (dt) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
export const dow = (s) => parse(s).getDay(); // 0=일
export const todayStr = () => ymd(new Date());

const SCI_PAIRS = [['phy', 'chem'], ['chem', 'bio'], ['bio', 'phy']];
const SPILL = ['calc', 'alg', 'phy', 'chem', 'bio', 'adv', 'olym', 'eng'];

export function dayType(d) {
  if (d < VACATION_START) {
    const w = dow(d);
    return (w === 0 || w === 6 || d.endsWith('-12-25')) ? 'weekend6' : 'weekday3';
  }
  if (d >= SHORT_WEEK[0] && d <= SHORT_WEEK[1]) return 'short4';
  if (dow(d) === 0) return 'sunday5';
  return 'full10';
}

export const DAY_LABEL = {
  weekday3: '학기 중 평일', weekend6: '주말', full10: '방학',
  sunday5: '일요일 반휴', short4: '4시간 주간',
};
const hm = (m) => { const h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`; };
export const dayLabel = (d) => `${DAY_LABEL[dayType(d)]} · ${hm(goalFor(d))}`;

// 페이스: 방학 기간(12/31~) 하루 분량 배율. 목표일(2/28)에 딱 맞춰 끝나도록 fitPace가 정한다.
// 학기 중(12/12~12/30) 3h·6h는 그대로 둔다.
let PACE = 1;
export const getPace = () => PACE;
const r5 = (m) => Math.max(15, Math.round(m / 5) * 5);

export function slotsFor(d) {
  const base = baseSlots(d);
  if (PACE === 1 || d < VACATION_START) return base;
  return base.map(([s, m]) => [s, r5(m * PACE)]);
}
function baseSlots(d) {
  const t = dayType(d);
  const pair = SCI_PAIRS[((diffDays(VACATION_START, d) % 3) + 3) % 3];
  switch (t) {
    case 'weekday3': return [['alg', 90], ['calc', 60], ['eng', 30]];
    case 'weekend6': return [['alg', 120], ['calc', 120], ['phy', 60], ['eng', 60]];
    case 'short4':   return [['alg', 60], ['calc', 60], [pair[0], 60], ['eng', 60]];
    case 'sunday5':  return [['alg', 60], ['calc', 60], [pair[0], 60], [pair[1], 60], ['eng', 60]];
    default: {
      const w = dow(d);
      const flex = (w === 1 || w === 3 || w === 5) ? 'olym' : 'adv';
      return [['alg', 90], ['calc', 120], [pair[0], 105], [pair[1], 105], [flex, 90], ['eng', 60], ['buffer', 30]];
    }
  }
}
export const goalFor = (d) => slotsFor(d).reduce((a, [, m]) => a + m, 0);

export function effMin(t, speed) {
  return Math.max(10, Math.round(t.min * (speed?.[t.s] ?? 1)));
}

/**
 * state.done: {id: {date, actual}}  state.dayPlans: {date: [ids]}  state.speed: {s: factor}
 * 반환: plan {date: [ids]}, finish {s: date}, unscheduled 개수
 */
export function simulate(state, today, maxDate = '2027-06-30') {
  const done = state.done || {};
  const dayOf = {};
  for (const [id, v] of Object.entries(done)) dayOf[id] = v.date;

  const remaining = {};
  for (const t of TASKS) {
    if (done[t.id]) continue;
    (remaining[t.s] ||= []).push(t);
  }
  const plan = {};
  const finish = {};
  for (const t of TASKS) if (done[t.id]) finish[t.s] = finish[t.s] && finish[t.s] > done[t.id].date ? finish[t.s] : done[t.id].date;

  const eligible = (t, d) => t.deps.every(([dep, gap]) => dayOf[dep] && addDays(dayOf[dep], gap) <= d);
  const take = (t, d) => {
    dayOf[t.id] = d;
    (plan[d] ||= []).push(t.id);
    const arr = remaining[t.s];
    arr.splice(arr.indexOf(t), 1);
    finish[t.s] = d;
  };

  let dayLeft = Infinity;
  const fill = (s, minutes, d, reviewsOnly = false) => {
    let rem = minutes, took = false;
    const arr = remaining[s] || [];
    while (rem > 0) {
      const t = arr.find((x) => (!reviewsOnly || x.isReview) && eligible(x, d));
      if (!t) break;
      const m = effMin(t, state.speed);
      if (m <= dayLeft && (rem - m >= -15 || (!took && rem >= 30))) { take(t, d); rem -= m; dayLeft -= m; took = true; }
      else break;
    }
    return rem;
  };
  const exhausted = (s) => !(remaining[s] && remaining[s].length);
  const spill = (rem, d, skip) => {
    for (const s of SPILL) {
      if (rem < 25) break;
      if (s === skip || exhausted(s)) continue;
      rem = fill(s, rem, d);
    }
    return rem;
  };

  // 슬롯이 막혀서(다음 단계는 내일부터 등) 남은 시간은 하루 끝에 모아서 다른 과목으로 채운다
  const POOL = ['adv', 'bio', 'chem', 'phy', 'olym', 'calc', 'alg', 'eng'];
  const runDay = (d) => {
    let pool = 0;
    dayLeft = goalFor(d) + 10;
    for (const [s, m] of slotsFor(d)) {
      if (s === 'buffer') {
        let rem = m;
        for (const x of ['alg', 'calc']) rem = fill(x, rem, d, true);
        pool += Math.max(0, rem);
        continue;
      }
      let rem = exhausted(s) ? m : fill(s, m, d);
      if (exhausted(s) && rem >= 25) rem = spill(rem, d, s);
      pool += Math.max(0, rem);
    }
    for (const s of POOL) {
      if (pool < 30) break;
      if (exhausted(s)) continue;
      pool = fill(s, pool, d);
    }
  };

  // 오늘: 고정된 목록이 있으면 그대로
  const frozen = state.dayPlans?.[today];
  if (frozen) {
    for (const id of frozen) {
      const t = TASK[id];
      if (!t) continue;
      if (done[id]) { (plan[today] ||= []).push(id); continue; }
      take(t, today);
    }
  } else {
    runDay(today);
  }

  let d = addDays(today, 1);
  const anyLeft = () => Object.values(remaining).some((a) => a.length);
  while (anyLeft() && d <= maxDate) { runDay(d); d = addDays(d, 1); }

  const unscheduled = Object.values(remaining).reduce((a, x) => a + x.length, 0);
  return { plan, finish, unscheduled };
}

// 목표일(END_DATE)에 끝나는 가장 가벼운 페이스를 찾는다 (0.5 ~ 1)
const lastFinish = (r) => Object.values(r.finish).sort().pop() || '';
let paceKey = '';
export function fitPace(state, today) {
  const key = today + '|' + Object.keys(state.done || {}).length + '|' + JSON.stringify(state.speed || {}) + '|' + (state.dayPlans?.[today] || []).join(',');
  if (key === paceKey) return PACE;
  let lo = 0.5, hi = 1;
  PACE = 1;
  if (lastFinish(simulate(state, today)) > END_DATE) { paceKey = key; return PACE; } // 꽉 채워도 넘치면 최대 페이스
  for (let i = 0; i < 9; i++) {
    PACE = (lo + hi) / 2;
    const r = simulate(state, today);
    if (r.unscheduled === 0 && lastFinish(r) <= END_DATE) hi = PACE; else lo = PACE;
  }
  PACE = hi;
  paceKey = key;
  return PACE;
}

// 남은 날짜 (목표일까지)
export const ddayTo = (d) => diffDays(d, END_DATE);
export const isBuffer = (d) => d > END_DATE && d <= BUFFER_END;
