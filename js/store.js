// 상태 저장 (localStorage) + 위젯 동기화
const KEY = 'winterStudy.v1';

const fresh = () => ({
  v: 1,
  done: {},        // taskId -> { date, actual(min|null) }
  sessions: [],    // { date, s, task, min, end }
  dayPlans: {},    // date -> [taskId]
  timer: null,     // { task, s, start(ms), acc(ms), paused }
  speed: {},       // s -> factor
  settings: { syncUrl: '', token: '', morning: '07:30', remind: '15:00', night: '22:00' },
});

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const s = JSON.parse(raw);
    const f = fresh();
    return { ...f, ...s, settings: { ...f.settings, ...(s.settings || {}) } };
  } catch {
    return fresh();
  }
}

let saveHook = null;
export const onSave = (fn) => { saveHook = fn; };

export function save(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
  saveHook && saveHook(state);
}

export function exportJSON(state) {
  return JSON.stringify(state, null, 1);
}
export function importJSON(text) {
  const s = JSON.parse(text);
  if (!s || s.v !== 1 || typeof s.done !== 'object') throw new Error('형식이 맞지 않아');
  return s;
}
export function reset() {
  localStorage.removeItem(KEY);
  return fresh();
}

// 위젯용 요약을 Apps Script로 보낸다 (no-cors, text/plain → 사전요청 없음)
let syncTimer = null;
export function queueSync(state, summary) {
  const { syncUrl, token } = state.settings;
  if (!syncUrl || !token) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    fetch(syncUrl, {
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token, summary }),
    }).catch(() => {});
  }, 1500);
}
