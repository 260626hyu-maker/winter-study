// 겨울공부 — Scriptable 위젯 + 알림
// 홈 화면(작게·중간·크게·아주 크게)과 잠금화면(원형·직사각형·한 줄) 위젯 모두 이 스크립트 하나로 동작해.
// 위젯이 새로 고쳐질 때마다 아침 요약·진도 리마인드·밤 마감 알림을 다시 예약해.

// ───── 여기 세 줄만 채우기 ─────
const SYNC_URL = 'https://script.google.com/macros/s/여기에_배포ID/exec';
const TOKEN = '여기에_비밀키';
const APP_URL = 'https://260626hyu-maker.github.io/winter-study/';
// ───────────────────────────

const C = {
  bg1: new Color('#0B1022'), bg2: new Color('#1A1440'),
  ink: new Color('#EEF2FF'), ink2: new Color('#EEF2FF', 0.62), ink3: new Color('#EEF2FF', 0.38),
  accent: new Color('#8EA8FF'), good: new Color('#4ADE9B'), warn: new Color('#FFB357'),
};
const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), 'winter-study-cache.json');
const statePath = fm.joinPath(fm.documentsDirectory(), 'winter-study-notify.json');

async function getSummary() {
  try {
    const r = new Request(`${SYNC_URL}?token=${encodeURIComponent(TOKEN)}`);
    r.timeoutInterval = 10;
    const s = await r.loadJSON();
    if (s && s.date) { fm.writeString(cachePath, JSON.stringify(s)); return s; }
  } catch (e) { /* 오프라인이면 캐시 사용 */ }
  return fm.fileExists(cachePath) ? JSON.parse(fm.readString(cachePath)) : null;
}

const fmtH = (m) => { m = Math.round(m || 0); const h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`; };
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const at = (hhmm, base = new Date()) => { const [h, m] = (hhmm || '07:30').split(':').map(Number); const d = new Date(base); d.setHours(h, m, 0, 0); return d; };

function ring(pct, size, color, width = 0.13) {
  const dc = new DrawContext();
  dc.size = new Size(size, size); dc.opaque = false; dc.respectScreenScale = true;
  const lw = size * width, r = (size - lw) / 2, c = size / 2;
  dc.setStrokeColor(new Color('#FFFFFF', 0.13)); dc.setLineWidth(lw);
  dc.strokeEllipse(new Rect(lw / 2, lw / 2, size - lw, size - lw));
  pct = Math.max(0, Math.min(1, pct));
  if (pct > 0.005) {
    const p = new Path(), n = Math.max(3, Math.round(120 * pct));
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI / 2 + 2 * Math.PI * pct * (i / n);
      const pt = new Point(c + r * Math.cos(a), c + r * Math.sin(a));
      i ? p.addLine(pt) : p.move(pt);
    }
    dc.addPath(p); dc.setStrokeColor(color); dc.setLineWidth(lw); dc.strokePath();
    // 끝 점을 둥글게
    const a = -Math.PI / 2 + 2 * Math.PI * pct;
    for (const t of [-Math.PI / 2, a]) {
      dc.setFillColor(color);
      dc.fillEllipse(new Rect(c + r * Math.cos(t) - lw / 2, c + r * Math.sin(t) - lw / 2, lw, lw));
    }
  }
  return dc.getImage();
}

function bg(w) {
  const g = new LinearGradient();
  g.colors = [C.bg1, C.bg2]; g.locations = [0, 1];
  g.startPoint = new Point(0, 0); g.endPoint = new Point(1, 1);
  w.backgroundGradient = g;
}
const T = (stack, text, size, color = C.ink, weight = 'bold') => {
  const t = stack.addText(text);
  t.font = weight === 'bold' ? Font.boldRoundedSystemFont(size) : weight === 'heavy' ? Font.heavyRoundedSystemFont(size) : Font.mediumRoundedSystemFont(size);
  t.textColor = color; t.lineLimit = 1; t.minimumScaleFactor = 0.7;
  return t;
};

function buildWidget(s, family) {
  const w = new ListWidget();
  w.url = APP_URL;
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  if (!s) { bg(w); T(w, '겨울공부', 15); T(w, '동기화 주소를 확인해 줘', 12, C.ink2, 'medium'); return w; }
  const pct = s.goal ? s.studied / s.goal : 0;
  const stale = s.date !== ymd(new Date());

  // ── 잠금화면
  if (family === 'accessoryInline') {
    w.addText(s.running ? `⏱ ${s.running.s} 공부 중 · 순공 ${fmtH(s.studied)}` : `📚 ${fmtH(s.studied)}/${fmtH(s.goal)} · 다음 ${s.next ? s.next.s : '없음'}`);
    return w;
  }
  if (family === 'accessoryCircular') {
    const st = w.addStack(); st.layoutVertically(); st.centerAlignContent();
    const img = st.addImage(ring(pct, 64, Color.white(), 0.14)); img.imageSize = new Size(58, 58);
    w.addSpacer(0);
    const tx = w.addText(`${Math.round(pct * 100)}%`); tx.font = Font.boldRoundedSystemFont(11); tx.centerAlignText();
    return w;
  }
  if (family === 'accessoryRectangular') {
    if (s.running && !s.running.paused) {
      T(w, `${s.running.s} 공부 중`, 13, Color.white(), 'heavy');
      const d = w.addDate(new Date(s.running.since)); d.applyTimerStyle(); d.font = Font.boldRoundedSystemFont(20);
      T(w, s.running.label, 11, Color.white(), 'medium');
    } else {
      T(w, `순공 ${fmtH(s.studied)} / ${fmtH(s.goal)}`, 14, Color.white(), 'heavy');
      T(w, `완료 ${s.doneCount}/${s.total} · ${Math.round(pct * 100)}%`, 12, Color.white(), 'medium');
      T(w, s.next ? `다음 ${s.next.s} · ${s.next.t}` : '오늘 계획 끝! 🎉', 11, Color.white(), 'medium');
    }
    return w;
  }

  // ── 홈 화면
  bg(w);
  w.setPadding(14, 14, 14, 14);
  if (family === 'small') {
    const top = w.addStack(); top.centerAlignContent();
    T(top, '오늘 순공', 11, C.ink2); top.addSpacer();
    T(top, `D-${s.dday}`, 11, C.accent);
    w.addSpacer(6);
    const mid = w.addStack(); mid.centerAlignContent();
    mid.addSpacer();
    const im = mid.addImage(ring(pct, 160, C.accent)); im.imageSize = new Size(70, 70);
    mid.addSpacer();
    w.addSpacer(6);
    const b = T(w, fmtH(s.studied), 20, C.ink, 'heavy'); b.centerAlignText();
    const n = T(w, s.next ? `다음 ${s.next.s}` : '다 끝났어 🎉', 11, C.ink2, 'medium'); n.centerAlignText();
    return w;
  }

  const big = family === 'large' || family === 'extraLarge';
  const head = w.addStack(); head.centerAlignContent();
  T(head, stale ? '겨울공부 · 앱을 열어 오늘 계획 불러오기' : '겨울공부', 13, C.ink2);
  head.addSpacer();
  T(head, `목표일 D-${s.dday}`, 12, C.accent);
  w.addSpacer(10);

  const row = w.addStack(); row.centerAlignContent();
  const left = row.addStack(); left.layoutVertically(); left.centerAlignContent();
  const im = left.addImage(ring(pct, 200, C.accent)); im.imageSize = big ? new Size(96, 96) : new Size(78, 78);
  row.addSpacer(14);
  const right = row.addStack(); right.layoutVertically();
  T(right, fmtH(s.studied), big ? 30 : 26, C.ink, 'heavy');
  T(right, `목표 ${fmtH(s.goal)} · ${Math.round(pct * 100)}% · 완료 ${s.doneCount}/${s.total}`, 12, C.ink2, 'medium');
  right.addSpacer(6);
  if (s.running) {
    const rs = right.addStack(); rs.centerAlignContent();
    T(rs, s.running.paused ? '⏸ ' : '⏱ ', 13, C.good);
    if (!s.running.paused) { const d = rs.addDate(new Date(s.running.since)); d.applyTimerStyle(); d.font = Font.boldRoundedSystemFont(13); d.textColor = C.good; }
    T(rs, `  ${s.running.s}`, 13, C.good);
  } else if (s.next) {
    T(right, `다음 · ${s.next.s} ${s.next.t}`, 13, C.ink);
  }
  row.addSpacer();

  if (big) {
    w.addSpacer(12);
    const list = (s.tasks || []).slice(0, family === 'extraLarge' ? 12 : 7);
    for (const t of list) {
      const li = w.addStack(); li.centerAlignContent(); li.spacing = 8;
      const dot = li.addStack(); dot.size = new Size(8, 8); dot.cornerRadius = 4; dot.backgroundColor = new Color(t.c, t.done ? 0.35 : 1);
      T(li, t.s, 12, new Color(t.c, t.done ? 0.5 : 1));
      const tt = T(li, t.t, 13, t.done ? C.ink3 : C.ink, 'medium');
      li.addSpacer();
      T(li, t.done ? '✓' : fmtH(t.min), 12, t.done ? C.good : C.ink3, 'medium');
      w.addSpacer(5);
    }
    if ((s.tasks || []).length > list.length) T(w, `+ ${s.tasks.length - list.length}개 더`, 11, C.ink3, 'medium');
    w.addSpacer();
  }
  return w;
}

// ───── 알림 예약
async function scheduleNotifications(s) {
  if (!s) return;
  const now = new Date();
  const st = s.settings || {};
  const memo = fm.fileExists(statePath) ? JSON.parse(fm.readString(statePath)) : {};
  const isToday = s.date === ymd(now);
  const pct = s.goal ? s.studied / s.goal : 0;
  const left = (s.tasks || []).filter((t) => !t.done);

  // 1) 아침 요약: 오늘 아침 시간이 지났으면 내일 아침으로
  let m = at(st.morning, now);
  let lines = isToday ? left.map((t) => `${t.s} · ${t.t}`) : [];
  if (m <= now) { m = new Date(m.getTime() + 86400000); lines = s.tomorrow || []; }
  const nm = new Notification();
  nm.identifier = 'ws-morning'; nm.title = '오늘 할 일 ☀️';
  nm.body = lines.length ? lines.slice(0, 6).join('\n') + (lines.length > 6 ? `\n외 ${lines.length - 6}개` : '') : '앱을 열어서 오늘 계획을 확인해 줘';
  nm.openURL = APP_URL; nm.setTriggerDate(m);
  await nm.schedule();

  // 2) 진도 리마인드: 리마인드 시간 전인데 진행률이 낮으면 예약, 충분하면 취소
  const r = at(st.remind || '15:00', now);
  if (isToday && r > now && pct < 0.35 && left.length) {
    const n = new Notification();
    n.identifier = 'ws-remind'; n.title = '혹시 잊은 거 없어? 📌';
    n.body = `아직 ${Math.round(pct * 100)}% (${fmtH(s.studied)}/${fmtH(s.goal)}). 다음: ${left[0].s} · ${left[0].t}`;
    n.openURL = APP_URL; n.setTriggerDate(r);
    await n.schedule();
  } else {
    Notification.removePending(['ws-remind']);
  }

  // 3) 밤 마감
  const ni = at(st.night || '22:00', now);
  if (isToday && ni > now) {
    const n = new Notification();
    n.identifier = 'ws-night'; n.title = '오늘 마감 🌙';
    n.body = left.length ? `완료 ${s.doneCount}/${s.total}. 남은 ${left.length}개는 내일 계획으로 넘어가.` : `오늘 계획 다 끝! 순공 ${fmtH(s.studied)} 🎉`;
    n.openURL = APP_URL; n.setTriggerDate(ni);
    await n.schedule();
  }

  // 4) 너무 오래 쉬는 중: 9~21시, 타이머 꺼짐, 마지막 공부 후 90분 넘음, 2시간에 한 번만
  const h = now.getHours();
  const idle = s.lastActive ? (now - s.lastActive) / 60000 : 0;
  if (isToday && !s.running && left.length && h >= 9 && h < 21 && idle > 90 && (!memo.idleAt || now - memo.idleAt > 2 * 3600 * 1000)) {
    const n = new Notification();
    n.identifier = 'ws-idle'; n.title = '쉬는 시간이 길어지고 있어 ⏳';
    n.body = `마지막 공부 후 ${Math.round(idle)}분. 다음: ${left[0].s} · ${left[0].t}`;
    n.openURL = APP_URL;
    await n.schedule();
    memo.idleAt = now.getTime();
    fm.writeString(statePath, JSON.stringify(memo));
  }
}

// ───── 실행
const s = await getSummary();
await scheduleNotifications(s);
if (config.runsInWidget || config.runsInAccessoryWidget) {
  Script.setWidget(buildWidget(s, config.widgetFamily));
} else {
  // 앱에서 직접 실행하면 미리보기 + 예약된 알림 확인
  const w = buildWidget(s, 'large');
  await w.presentLarge();
  const pend = (await Notification.allPending()).filter((n) => n.identifier.startsWith('ws-'));
  console.log('예약된 알림: ' + pend.map((n) => n.identifier).join(' / '));
}
Script.complete();
