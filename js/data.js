// 교재·단원 데이터와 할 일(task) 생성
// 시간(min)은 추정치 — 앱의 '속도 보정'이 실측값으로 조정한다.

export const END_DATE = '2027-02-28';      // 목표일: 여기까지 전부 끝내기 (하루 분량은 여기에 맞춰 자동 조절)
export const BUFFER_END = '2027-03-01';    // 3/1 = 개학 전날 여유
export const SCHOOL_START = '2027-03-02';
export const START_DATE = '2026-12-12';
export const VACATION_START = '2026-12-31';
export const SHORT_WEEK = ['2027-01-10', '2027-01-16']; // 하루 4h

export const STREAMS = {
  alg:  { name: '대수',       short: '대수', color: '#7C9CFF', glow: '#4F6BFF' },
  calc: { name: '미적분Ⅰ',    short: '미적', color: '#B18CFF', glow: '#8B5CF6' },
  phy:  { name: '물리학',     short: '물리', color: '#4CC9F0', glow: '#0EA5E9' },
  chem: { name: '화학',       short: '화학', color: '#FFB357', glow: '#F59E0B' },
  bio:  { name: '생명과학',   short: '생명', color: '#4ADE9B', glow: '#10B981' },
  adv:  { name: '물리2·화학2', short: '물화2', color: '#2DD4BF', glow: '#14B8A6' },
  eng:  { name: '영어',       short: '영어', color: '#FF7EB6', glow: '#EC4899' },
  olym: { name: '물리 올림피아드', short: '올림', color: '#FDE047', glow: '#EAB308' },
};

export const PHASE = {
  concept: '개념', s1: '스텝1', s2: '스텝2', review: '오답 2회독',
  wanja: '완자', xi: '자이', read: '독해', rank: '서술형', mock: '모의고사', study: '학습', prob: '문제',
};

// 큰 덩어리를 maxMin 이하 조각으로 나눈다
function split(total, maxMin = 50) {
  const n = Math.max(1, Math.ceil(total / maxMin));
  const each = Math.round(total / n);
  return Array.from({ length: n }, () => each);
}

// 쪽 범위 [a,b]를 n조각으로 — snaps(소단원 시작 쪽) 근처면 거기서 끊는다
function pgSplit(range, n, snaps = []) {
  if (!range) return Array(n).fill(null);
  const [a, b] = range, out = [];
  let st = a;
  for (let k = 1; k <= n; k++) {
    let e = b;
    if (k < n) {
      let x = a + Math.round((k * (b - a + 1)) / n);
      const near = snaps.filter((p) => p > st + 1 && Math.abs(p - x) <= 4)
        .sort((p, q) => Math.abs(p - x) - Math.abs(q - x))[0];
      if (near) x = near;
      e = Math.max(st, x - 1);
    }
    out.push([st, e]);
    st = e + 1;
  }
  return out;
}
const pg = (r) => (!r ? '' : r[0] === r[1] ? `p.${r[0]}` : `p.${r[0]}–${r[1]}`);

let tasks = [];
const byId = {};
function add(t) {
  tasks.push(t);
  byId[t.id] = t;
  return t;
}
const last = (arr) => arr[arr.length - 1];

// ───────── 수학: 바이블 개념 → (같은 날) 고쟁이 스텝1 → (다음 날) 스텝2 → (1주 뒤) 오답 2회독
function mathStream(s, book, units) {
  let prevS1Last = null, prevS2Last = null;
  units.forEach((u, ui) => {
    const ids = { concept: [], s1: [], s2: [], review: [] };
    // 개념
    u.bible.forEach(([name, min, range, snaps], bi) => {
      const parts = split(min, 50), prs = pgSplit(range, parts.length, snaps);
      parts.forEach((m, ci, all) => {
        const id = `${s}-u${ui}-c${bi}-${ci}`;
        const deps = [];
        const prevC = last(ids.concept);
        if (prevC) deps.push([prevC, 0]);
        else {
          if (prevS1Last) deps.push([prevS1Last, 0]);   // 앞 단원 스텝1 끝나야 다음 개념
          if (ui >= 2 && units[ui - 2]._s2Last) deps.push([units[ui - 2]._s2Last, 0]);
        }
        add({ id, s, phase: 'concept', unit: u.g, book: '수학의 바이블',
          label: `${name}`, part: all.length > 1 ? `${ci + 1}/${all.length}` : '', pages: pg(prs[ci]), min: m, deps });
        ids.concept.push(id);
      });
    });
    // 스텝1 (같은 날 가능)
    const np = (r) => r[1] - r[0] + 1;   // 고쟁이는 쪽수로 시간 추정 (스텝1 16분/쪽, 스텝2 17분/쪽)
    const s1parts = split(u.s1 ?? (u.s1p ? np(u.s1p) * 16 : 120), 50), s1pr = pgSplit(u.s1p, s1parts.length);
    s1parts.forEach((m, ci, all) => {
      const id = `${s}-u${ui}-s1-${ci}`;
      const prev = ci === 0 ? last(ids.concept) : last(ids.s1);
      add({ id, s, phase: 's1', unit: u.g, book: '고쟁이', label: u.g,
        part: all.length > 1 ? `${ci + 1}/${all.length}` : '', pages: pg(s1pr[ci]), min: m, deps: [[prev, 0]] });
      ids.s1.push(id);
    });
    // 스텝2 (다음 날부터)
    const s2parts = split(u.s2 ?? (u.s2p ? np(u.s2p) * 17 : 240), 50), s2pr = pgSplit(u.s2p, s2parts.length);
    s2parts.forEach((m, ci, all) => {
      const id = `${s}-u${ui}-s2-${ci}`;
      const deps = ci === 0 ? [[last(ids.s1), 1]] : [[last(ids.s2), 0]];
      if (ci === 0 && prevS2Last) deps.push([prevS2Last, 0]);
      add({ id, s, phase: 's2', unit: u.g, book: '고쟁이', label: u.g,
        part: all.length > 1 ? `${ci + 1}/${all.length}` : '', pages: pg(s2pr[ci]), min: m, deps });
      ids.s2.push(id);
    });
    // 오답 2회독 (스텝2 끝나고 7일 뒤)
    const rvparts = split(u.review ?? 90, 50), rvpr = pgSplit(u.s2p, rvparts.length);
    rvparts.forEach((m, ci, all) => {
      const id = `${s}-u${ui}-rv-${ci}`;
      add({ id, s, phase: 'review', unit: u.g, book: '고쟁이', label: `${u.g} 스텝2 오답`,
        part: all.length > 1 ? `${ci + 1}/${all.length}` : '', pages: pg(rvpr[ci]), min: m,
        deps: [[last(ids.s2), 7]], isReview: true });
    });
    prevS1Last = last(ids.s1);
    prevS2Last = last(ids.s2);
    u._s2Last = prevS2Last;
  });
}

// 쪽 = 교재에 인쇄된 쪽 번호 (바이블 개념on 대수 / 유형내신 고쟁이 대수)
mathStream('alg', '대수', [
  { g: '지수와 로그', s1p: [9, 17], s2p: [18, 32],
    bible: [['01 지수', 40, [11, 44], [20, 38]], ['02 로그', 40, [45, 78], [50, 64, 72]]] },
  { g: '지수함수와 로그함수', s1p: [41, 48], s2p: [49, 66],
    bible: [['03 지수함수와 로그함수', 40, [79, 140], [106, 134]], ['04 지수·로그함수의 활용', 40, [141, 194], [162, 188]]] },
  { g: '삼각함수', s1p: [80, 89], s2p: [90, 112],
    bible: [['05 삼각함수', 40, [195, 232], [210, 226]], ['06 삼각함수의 그래프', 90, [233, 286], [252, 266, 280]]] },
  { g: '사인법칙과 코사인법칙', s1p: [122, 127], s2p: [128, 143],
    bible: [['07 삼각함수의 활용', 150, [287, 326], [308, 320]]] },
  { g: '등차수열과 등비수열', s1p: [150, 157], s2p: [158, 166],
    bible: [['08 등차수열과 등비수열', 180, [327, 388], [354, 382]]] },
  { g: '수열의 합', s1p: [174, 179], s2p: [180, 188],
    bible: [['09 수열의 합', 180, [389, 422], [396, 406, 416]]] },
  { g: '수학적 귀납법', s1p: [197, 201], s2p: [202, 212],
    bible: [['10 수학적 귀납법', 150, [423, 456], [442, 450]]] },
]);

// 바이블 미적분Ⅰ 쪽. 고쟁이 미적분Ⅰ은 PDF가 없어(드라이브 것은 2015 개정 '미적분') 스텝 쪽은 비워 둠
mathStream('calc', '미적분Ⅰ', [
  ['함수의 극한', [11, 58], [18, 24, 40, 52]], ['함수의 연속', [59, 88], [70, 82]],
  ['미분계수와 도함수', [89, 134], [110, 128]], ['도함수의 활용 (1)', [135, 166], [152, 160]],
  ['도함수의 활용 (2)', [167, 212], [176, 186, 206]], ['도함수의 활용 (3)', [213, 248], [230, 242]],
  ['부정적분', [249, 276], [254, 270]], ['정적분', [277, 320], [290, 300, 314]],
  ['정적분의 활용', [321, 354], [340, 350]],
].map(([n, r, sn], i) => ({ g: n, bible: [[`${String(i + 1).padStart(2, '0')} ${n}`, 150, r, sn]] })));

// ───────── 과학: 완자 개념 → (다음 날) 같은 단원 자이스토리
function sciStream(s, units, extras, mids = {}) {
  const W = [], X = [];
  let prevW = null;
  units.forEach(([wName, wMin, xis, wPages], k) => {
    const wid = `${s}-w${k}`;
    const deps = [];
    if (prevW) deps.push([prevW, 0]);
    if (X.length >= 2) deps.push([X[X.length - 2], 0]); // 완자가 자이보다 2단원 넘게 앞서지 않게
    add({ id: wid, s, phase: 'wanja', book: '완자', label: wName, part: '', pages: pg(wPages), min: wMin, deps });
    W.push(wid);
    prevW = wid;
    if (mids[k]) {   // 완자 중단원 마무리 (핵심 정리 + 마무리 문제 + 고난도)
      const mid = `${s}-m${k}`;
      add({ id: mid, s, phase: 'prob', book: '완자', label: `중단원 마무리 — ${mids[k][0]}`, part: '',
        pages: pg(mids[k][1]), min: mids[k][2] ?? 40, deps: [[wid, 0]] });
      prevW = mid;
    }
    xis.forEach(([xName, xMin], j) => {
      const xid = `${s}-x${k}-${j}`;
      const d = [[wid, 1]];
      if (X.length) d.push([last(X), 0]);
      add({ id: xid, s, phase: 'xi', book: '자이스토리', label: xName, part: '', min: xMin, deps: d });
      X.push(xid);
    });
    (extras[k] || []).forEach(([eName, eMin], j) => {
      const eid = `${s}-e${k}-${j}`;
      add({ id: eid, s, phase: eName.includes('모의') ? 'mock' : 'xi', book: '자이스토리',
        label: eName, part: '', min: eMin, deps: [[last(X), 0]] });
      X.push(eid);
    });
  });
}

sciStream('phy', [
  ['평형과 안정성', 55, [['A 평형과 안정성', 60]]],
  ['가속도 법칙', 55, [['B 가속도 법칙', 60]]],
  ['등가속도 운동', 60, [['C 등가속도 운동 [고난도]', 90]]],
  ['작용 반작용과 운동량 보존', 60, [['D 작용 반작용과 운동량 보존', 70]]],
  ['역학적 에너지 보존', 60, [['E 역학적 에너지 보존 [1등급]', 90]]],
  ['열과 에너지', 50, [['F 열과 에너지', 55]]],
  ['열효율', 50, [['G 열효율', 55]]],
  ['전기장과 전위차', 60, [['H 전기장과 전위차', 65]]],
  ['저항의 연결과 소비 전력', 60, [['I 저항의 연결과 소비 전력', 65]]],
  ['축전기', 55, [['J 축전기', 60]]],
  ['물질의 자성', 50, [['K 물질의 자성', 55]]],
  ['전류의 자기 작용', 60, [['L 전류의 자기 작용 [고난도]', 90]]],
  ['전자기 유도', 60, [['M 전자기 유도', 65]]],
  ['빛의 중첩과 간섭', 55, [['N 빛의 중첩과 간섭', 60]]],
  ['빛의 굴절', 50, [['O 빛의 굴절', 55]]],
  ['빛의 이중성', 50, [['P 빛의 이중성', 55]]],
  ['물질의 이중성', 50, [['Q 물질의 이중성', 55]]],
  ['에너지 준위', 50, [['R 에너지 준위와 스펙트럼', 55]]],
  ['에너지띠와 반도체', 60, [['S 에너지띠', 50], ['T 반도체', 50]]],
  ['특수 상대성 이론', 55, [['U 특수 상대성 이론', 60]]],
], {
  6: [['Ⅰ 힘과 에너지 대단원 마무리', 45]],
  12: [['Ⅱ 전기와 자기 대단원 마무리', 45]],
  19: [['Ⅲ 빛과 물질 대단원 마무리', 45], ['내신 대비 모의고사 1회', 50], ['내신 대비 모의고사 2회', 50], ['내신 대비 모의고사 3회', 50]],
});

sciStream('chem', [
  ['화학과 우리 생활', 50, [['A 화학과 현대 과학·기술·사회', 50]]],
  ['몰', 75, [['B 몰과 물질의 양', 90]]],
  ['화학 반응식', 75, [['C 화학 반응식과 양적 관계', 100]]],
  ['화학 결합의 전기적 성질', 70, [['D 화학 결합의 전기적 성질', 80]]],
  ['결합의 극성', 70, [['E 전기 음성도와 결합의 극성', 80]]],
  ['분자의 구조', 75, [['F 루이스 전자점식과 분자의 구조', 90]]],
  ['분자의 극성과 물질의 성질', 70, [['G 분자 구조와 물질의 성질', 80]]],
  ['화학 평형', 75, [['H 가역 반응과 화학 평형', 85]]],
  ['평형 상수와 반응의 진행 방향', 80, [['I 평형 상수와 반응의 진행 방향', 95]]],
  ['화학 평형 이동', 80, [['J 화학 평형 이동', 95]]],
  ['몰농도', 70, [['K 몰농도', 80]]],
  ['물의 자동 이온화와 pH', 75, [['L 물의 자동 이온화와 pH', 85]]],
  ['중화 반응', 80, [['M 중화 반응의 양적 관계', 100]]],
  ['중화 적정', 75, [['N 중화 적정', 90]]],
], {
  13: [['내신 대비 모의고사 1회', 50], ['내신 대비 모의고사 2회', 50], ['내신 대비 모의고사 3회', 50]],
});

sciStream('bio', [
  ['생물의 특성', 55, [['A 생물의 특성', 55]], [10, 19]],
  ['생명과학의 특성과 구성 단계', 55, [['B 생명과학의 특성과 구성 단계', 55]], [20, 24]],
  ['물질대사와 에너지', 70, [['C 생명활동과 에너지', 75]], [32, 39]],
  ['기관계의 통합적 작용', 70, [['D 기관계의 통합적 작용', 75]], [40, 53]],
  ['물질대사와 건강', 60, [['E 물질대사와 건강', 65]], [54, 58]],
  ['생태계의 구조와 기능', 70, [['F 생태계의 구조와 기능', 75]], [68, 85]],
  ['개체군', 65, [['G 개체군', 70]], [86, 94]],
  ['군집', 65, [['H 군집', 70]], [95, 113]],
  ['신경자극전도와 시냅스전달', 80, [['I 신경자극전도와 시냅스전달 [1등급]', 110]], [124, 141]],
  ['신경계의 구조와 기능', 70, [['J 사람의 신경계', 75]], [142, 157]],
  ['항상성 유지', 75, [['K 항상성 유지', 85]], [158, 175]],
  ['병원체와 방어작용', 65, [['L 병원체와 방어작용', 70]], [188, 199]],
  ['항원항체반응과 백신', 70, [['M 항원항체반응과 백신', 75]], [200, 213]],
  ['염색체와 유전자', 80, [['N 염색체, DNA, 유전자 [고난도]', 105]], [224, 233]],
  ['생식세포의 형성과 유전적 다양성', 80, [['O 생식세포 형성의 중요성 [고난도]', 105]], [234, 246]],
  ['생물의 진화', 65, [['P 생물의 진화', 70]], [256, 277]],
  ['생물의 분류체계', 60, [['Q 생물의 분류체계', 65]], [278, 281]],
  ['식물과 동물의 분류', 60, [['R 식물과 동물의 분류', 65]], [282, 295]],
], {
  7: [['생명 시스템의 구성 대단원 마무리', 45]],
  12: [['항상성과 몸의 조절 대단원 마무리', 45]],
  17: [['생명의 연속성과 다양성 대단원 마무리', 45], ['내신 대비 모의고사 1회', 50], ['내신 대비 모의고사 2회', 50], ['내신 대비 모의고사 3회', 50]],
}, {
  1: ['생명과학의 이해', [25, 29], 30],
  4: ['생명활동과 에너지', [59, 65], 40],
  7: ['생태계와 상호작용', [114, 121], 40],
  10: ['자극에 대한 반응과 항상성', [176, 185], 45],
  12: ['우리 몸의 방어작용', [214, 221], 40],
  14: ['유전정보와 생식세포의 형성', [247, 253], 40],
  17: ['생물의 진화와 다양성', [296, 303], 40],
});

// ───────── 물2·화2: 완자 한 바퀴 (역학과 에너지 → 화학 반응의 세계 → 물질과 에너지 → 전자기와 양자)
function seqStream(s, books) {
  let prev = null;
  books.forEach(([book, topics, min], bi) => {
    topics.forEach((t, ti) => {
      const id = `${s}-b${bi}-${ti}`;
      add({ id, s, phase: 'wanja', book: `완자 ${book}`, label: t, part: '', min,
        deps: prev ? [[prev, 0]] : [] });
      prev = id;
    });
  });
}
seqStream('adv', [
  ['역학과 에너지', ['힘의 합성', '포물선 운동', '등속 원운동과 진자 운동', '케플러 법칙과 중력', '탈출 속도',
    '일반 상대성 이론', '단열과 열팽창', '이상 기체 법칙', '열역학 제1법칙', '열역학 제2법칙', '단진동',
    '탄성파', '도플러 효과', '음파의 간섭', '정상파'], 70],
  ['화학 반응의 세계', ['산과 염기의 성질', '중화 적정', '염의 가수 분해와 완충 작용', '산화와 환원', '화학 전지',
    '전기 분해', '탄소 화합물', '고분자 화합물', '탄소 화합물의 유용성'], 105],
  ['물질과 에너지', ['기체의 성질', '혼합 기체', '액체', '고체', '물의 성질', '용액의 성질',
    '엔탈피와 열화학 반응식', '헤스 법칙', '화학 변화의 자발성', '화학 반응 속도',
    '유효 충돌과 활성화 에너지', '반응 속도에 영향을 주는 요인'], 90],
  ['전자기와 양자', ['전기장과 정전기 유도', '전류에 의한 자기장', '로런츠 힘', '전자기 유도',
    '저항, 축전기, 인덕터', '반도체 소자', '간섭과 회절', '광학 기기의 원리', '편광', '광전 효과',
    '레이저', '입자와 파동의 이중성', '양자 기술', '터널 효과와 불확정성 원리', '별빛의 생성과 스펙트럼'], 75],
]);

// ───────── 영어: 매3영 독해 ↔ RANK 77 서술형 번갈아, 이후 RANK 77 2회독
(() => {
  const s = 'eng';
  const reads = [];
  // 매3영 기출 고2 (키출판사): 14 Day, 하루 한 유형 7문항(단어 → 구문 → 독해) + 기출 마무리 TEST
  const M3 = ['글의 요지 / 주제 추론', '제목 추론 / 필자의 주장', '심경 파악 / 도표의 이해', '함축적 의미 추론',
    '내용 불일치', '어휘의 이해', '어법의 이해', '빈칸 추론 Ⅰ', '빈칸 추론 Ⅱ', '무관한 문장 찾기',
    '주어진 문장 넣기', '글의 순서 배열', '요약문 완성', '장문의 이해'];
  M3.forEach((ty, i) => {
    const day = `Day ${String(i + 1).padStart(2, '0')}`;
    const hard = i >= 7 && i <= 12;   // 빈칸·무관·삽입·순서·요약은 시간 조금 더
    reads.push({ phase: 'read', book: '매3영 기출 고2', label: `${day} ${ty} · 1~4번`, min: hard ? 40 : 35 });
    reads.push({ phase: 'read', book: '매3영 기출 고2', label: `${day} ${ty} · 5~7번 + 마무리 TEST`, min: hard ? 35 : 30 });
  });
  // RANK 77 쪽: Rank r = 16 + 24·블록 + 2·순번 (블록마다 Rank 11개 + 실전 모의고사 2쪽)
  const rp = (r) => 16 + 24 * Math.floor((r - 1) / 11) + 2 * ((r - 1) % 11);
  const r2 = (n) => String(n).padStart(2, '0');
  const ranks = [];
  for (let b = 0; b < 7; b++) {
    for (const [x, y] of [[1, 4], [5, 8], [9, 11]]) {
      const r = 11 * b + x, e = 11 * b + y;
      const first = r === 1;
      ranks.push({ phase: 'rank', book: 'RANK 77', label: `${first ? '준비편 + ' : ''}Rank ${r2(r)}~${r2(e)}`,
        pages: pg([first ? 10 : rp(r), rp(e) + 1]), min: (y - x + 1) * 10 + (first ? 10 : 0) });
    }
    ranks.push({ phase: 'mock', book: 'RANK 77', label: `실전 모의고사 ${b + 1}회`, pages: pg([38 + 24 * b, 39 + 24 * b]), min: 30 });
  }
  const merged = [];
  const n = Math.max(reads.length, ranks.length);
  for (let i = 0; i < n; i++) { if (reads[i]) merged.push(reads[i]); if (ranks[i]) merged.push(ranks[i]); }
  for (let b = 0; b < 7; b++) {
    merged.push({ phase: 'rank', book: 'RANK 77', label: `2회독 Rank ${r2(11 * b + 1)}~${r2(11 * b + 11)} + 실전 ${b + 1}회 (체크·오답 위주)`,
      pages: pg([rp(11 * b + 1), 39 + 24 * b]), min: 60 });
  }
  let prev = null;
  merged.forEach((t, i) => {
    const id = `${s}-${i}`;
    add({ id, s, part: '', deps: prev ? [[prev, 0]] : [], ...t });
    prev = id;
  });
})();

// ───────── 물리 올림피아드: 올림피아드 과학의 지름길 물리 (중급편)
(() => {
  const s = 'olym', book = '지름길 물리 중급편';
  const items = [
    ['Ⅰ-01 운동의 기술', 'study', 90], ['Ⅰ-02 힘과 운동', 'study', 90], ['Ⅰ-03 원운동과 만유인력의 법칙', 'study', 90],
    ['Ⅰ 기초문제 (앞부분)', 'prob', 60], ['Ⅰ 기초문제 (중간)', 'prob', 60],
    ['Ⅰ-04 운동량과 충격량', 'study', 90], ['Ⅰ-05 돌림힘과 구조물의 안정성', 'study', 90],
    ['Ⅰ 기초문제 (뒷부분)', 'prob', 60],
    ['Ⅰ-06 유체', 'study', 90], ['Ⅰ-07 상대성 이론', 'study', 90],
    ['Ⅰ 기초문제 마무리', 'prob', 60], ['Ⅰ 기초문제 오답', 'prob', 60], ['Ⅰ 기초문제 오답 정리', 'prob', 60],
    ...Array.from({ length: 10 }, (_, i) => [`Ⅰ 실전문제 ${i + 1}/10`, 'prob', 75]),
    ['Ⅲ-01 일과 에너지', 'study', 90], ['Ⅲ-02 기체의 분자운동', 'study', 90], ['Ⅲ-03 열역학의 법칙', 'study', 90],
    ['Ⅲ 기초문제 1/3', 'prob', 60], ['Ⅲ 기초문제 2/3', 'prob', 60], ['Ⅲ 기초문제 3/3', 'prob', 60],
    ...Array.from({ length: 4 }, (_, i) => [`Ⅲ 실전문제 ${i + 1}/4`, 'prob', 75]),
    ['KPhO 기출 맛보기 1', 'prob', 120], ['KPhO 기출 맛보기 2', 'prob', 120],
  ];
  let prev = null;
  items.forEach(([label, phase, min], i) => {
    const id = `${s}-${i}`;
    add({ id, s, phase, book: label.startsWith('KPhO') ? '한국물리학회 기출' : book, label, part: '', min,
      deps: prev ? [[prev, 0]] : [] });
    prev = id;
  });
})();

export const TASKS = tasks;
export const TASK = byId;
export const ORDER = Object.fromEntries(tasks.map((t, i) => [t.id, i]));

// 과목별 전체 추정 시간(분)
export function streamTotals() {
  const out = {};
  for (const t of tasks) out[t.s] = (out[t.s] || 0) + t.min;
  return out;
}
