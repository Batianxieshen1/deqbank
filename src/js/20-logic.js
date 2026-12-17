/* ============================================================
   20 · 业务逻辑
   判分 / 记录 / 间隔重复 / 统计口径
   ============================================================ */
const todayKey = (t = Date.now()) => new Date(t).toLocaleDateString('sv-SE');
const sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));
const pct = x => Math.round(x * 100);
const fmtClock = s => { s = Math.max(0, s | 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const fmtDate = t => new Date(t).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' });
const fmtAgo = t => {
  if (!t) return '从未';
  const d = Math.floor((Date.now() - t) / DAY);
  if (d <= 0) return '今天';
  if (d === 1) return '昨天';
  if (d < 30) return d + ' 天前';
  return fmtDate(t);
};

/* ---------- 判分 ---------- */
function grade(q, ans){
  if (ans == null || ans === '') return false;
  if (q.type === 'tf') return ans === q.ans;
  const arr = Array.isArray(ans) ? ans : [ans];
  return sameSet(arr, q.ans);
}
function selfScore(q, picked){
  let s = 0;
  q.points.forEach((p, i) => { if (picked.includes(i)) s += p.w; });
  return Math.round(s * 10) / 10;
}
const answerText = q => (q.type === 'tf' ? q.ans : q.ans.join('、'));

/* ---------- 记录 ---------- */
function touchDay(kind){
  const k = todayKey();
  const d = DB.days[k] || (DB.days[k] = { n: 0, o: 0, r: 0 });
  d.n++;
  if (kind === 'obj') d.o++;
  return d;
}

/* 客观题作答：入账 + 错题本排期 */
function recordAnswer(no, ok){
  const r = rec(no);
  r.s++; r.lastAt = Date.now(); r.seen = true;
  if (ok) r.r++;
  const d = touchDay('obj');
  if (ok) d.r++;
  if (!ok) {
    const w = DB.wrong[no] || { c: 0, lv: 0, streak: 0 };
    w.c++; w.t = Date.now(); w.streak = 0; w.lv = 0; w.due = Date.now() + IV[0] * DAY;
    DB.wrong[no] = w;
  } else if (DB.wrong[no]) {
    const w = DB.wrong[no];
    w.streak = (w.streak || 0) + 1;
    if (w.streak >= OUT_STREAK) delete DB.wrong[no];           // 连对 3 次 = 掌握，出列
    else { w.lv = Math.min((w.lv || 0) + 1, IV.length - 1); w.due = Date.now() + IV[w.lv] * DAY; }
  }
  save();
}

/* 主观题自评：首次勾选时入账（不足六成进错题本），之后改动只更新自评分 */
function applySelfEval(q, picked, sess){
  const got = selfScore(q, picked);
  const ratio = q.marks ? got / q.marks : 0;
  const ok = ratio >= 0.6;
  const r = rec(q.no);
  r.lastAt = Date.now(); r.seen = true; r.self = ratio;
  sess.selfRec = sess.selfRec || {};
  if (!sess.selfRec[q.no]) {
    sess.selfRec[q.no] = { added: false };
    r.selfN = (r.selfN || 0) + 1;
    touchDay('subj');
    if (!ok) {
      const w = DB.wrong[q.no] || { c: 0, lv: 0, streak: 0 };
      w.c++; w.t = Date.now(); w.streak = 0; w.lv = 0; w.due = Date.now() + IV[0] * DAY;
      DB.wrong[q.no] = w;
      sess.selfRec[q.no].added = true;
    } else if (DB.wrong[q.no]) {
      const w = DB.wrong[q.no];
      w.streak = (w.streak || 0) + 1;
      if (w.streak >= OUT_STREAK) delete DB.wrong[q.no];
      else { w.lv = Math.min((w.lv || 0) + 1, IV.length - 1); w.due = Date.now() + IV[w.lv] * DAY; }
    }
  } else if (sess.selfRec[q.no].added && ok) {
    delete DB.wrong[q.no];        // 同一轮里补勾后达标，撤销刚加进去的错题记录
    sess.selfRec[q.no].added = false;
  }
  save();
  return { got, ok };
}

function toggleFlag(no){
  const r = rec(no);
  r.flag = !r.flag;
  if (r.flag && DB.wrong[no]) DB.wrong[no].due = Math.min(DB.wrong[no].due || 0, Date.now() + DAY);
  save();
  return r.flag;
}
function setNote(no, text){
  const r = rec(no);
  r.note = String(text || '').slice(0, 600);
  save();
}

/* ---------- 列表 ---------- */
const wrongNos = () => Object.keys(DB.wrong).map(Number).filter(n => BY_NO.has(n));
const dueList = () => wrongNos()
  .filter(n => (DB.wrong[n].due || 0) <= Date.now())
  .sort((a, b) => (DB.wrong[a].due - DB.wrong[b].due));
const wrongList = () => wrongNos()
  .sort((a, b) => (DB.wrong[b].c - DB.wrong[a].c) || (DB.wrong[b].t - DB.wrong[a].t));
const flagList = () => Object.keys(DB.q).map(Number).filter(n => DB.q[n].flag && BY_NO.has(n));
const doneCount = () => QS.filter(q => { const r = DB.q[q.no]; return r && (r.seen || r.s > 0); }).length;
const wrongCount = () => wrongNos().length;
function accuracy(){
  let n = 0, r = 0;
  Object.values(DB.q).forEach(x => { n += x.s; r += x.r; });
  return n ? r / n : 0;
}
const totalAttempts = () => Object.values(DB.q).reduce((a, x) => a + x.s, 0);

/* 掌握度：0 未学 / 1 学习中 / 2 已掌握 */
function mastery(no){
  const q = BY_NO.get(no), r = DB.q[no];
  if (!r || (!r.seen && !r.s)) return 0;
  if (DB.wrong[no]) return 1;
  if (isObj(q)) return (r.s > 0 && r.r / r.s >= 0.6) ? 2 : 1;
  return (r.self != null && r.self >= 0.6) ? 2 : 1;
}
function masteryCount(){
  const c = [0, 0, 0];
  QS.forEach(q => c[mastery(q.no)]++);
  return c;
}

/* 连续学习天数（今天没学则从昨天起算） */
function streak(){
  let n = 0, t = Date.now();
  if (!(DB.days[todayKey(t)] && DB.days[todayKey(t)].n > 0)) t -= DAY;
  for (let i = 0; i < 400; i++) {
    const d = DB.days[todayKey(t)];
    if (d && d.n > 0) { n++; t -= DAY; } else break;
  }
  return n;
}
const todayDone = () => (DB.days[todayKey()] || { n: 0 }).n || 0;

function topicStats(){
  return TOPICS.map(t => {
    const qs = QS.filter(q => q.topic === t.k);
    let n = 0, r = 0, seen = 0, wrong = 0;
    qs.forEach(q => {
      const x = DB.q[q.no];
      if (x) { n += x.s; r += x.r; if (x.seen || x.s) seen++; }
      if (DB.wrong[q.no]) wrong++;
    });
    return { k: t.k, name: t.n, count: qs.length, seen, wrong, n, r, acc: n ? r / n : 0 };
  });
}
function typeStats(){
  return TYPE_KEYS.map(k => {
    const qs = QS.filter(q => q.type === k);
    let n = 0, r = 0, seen = 0, selfSum = 0, selfN = 0;
    qs.forEach(q => {
      const x = DB.q[q.no];
      if (x) { n += x.s; r += x.r; if (x.seen || x.s) seen++; if (x.self != null) { selfSum += x.self; selfN++; } }
    });
    return { k, name: TYPE[k].n, count: qs.length, seen, n, r, acc: n ? r / n : 0, self: selfN ? selfSum / selfN : null };
  });
}

/* ---------- 选项顺序（练习可打乱，会话内固定） ---------- */
const TF_OPTS = [{ k: '对', t: '正确' }, { k: '错', t: '错误' }];
const SHUF = new Map();
function optsOf(q, shuffle){
  if (q.type === 'tf') return TF_OPTS;
  const base = q.opts || [];
  if (!shuffle) return base;
  let a = SHUF.get(q.no);
  if (!a) {
    a = base.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    SHUF.set(q.no, a);
  }
  return a;
}
const clearShuffle = () => SHUF.clear();

/* ---------- 案例题：把小问拆成清单 ---------- */
function formatQText(q){
  const t = esc(q.text);
  if (q.type !== 'case') return t;
  const m = t.match(/[（(]1[)）]/);
  if (!m) return t;
  const i = t.indexOf(m[0]);
  const stem = t.slice(0, i).trim();
  const parts = t.slice(i).split(/(?=[（(][1-9][)）])/).filter(x => x.trim());
  if (parts.length < 2) return t;
  return `<span class="stem">${stem}</span><div class="subqs">${parts.map(x => {
    const mm = x.trim().match(/^[（(]([1-9])[)）]\s*([\s\S]*)$/);
    return mm ? `<div class="subq"><b>(${mm[1]})</b><span>${mm[2]}</span></div>`
              : `<div class="subq"><span>${x.trim()}</span></div>`;
  }).join('')}</div>`;
}

/* 分数评价 */
function verdict(score){
  if (score >= 85) return '稳了，保持手感';
  if (score >= 70) return '及格线上，主观题是提分空间';
  if (score >= 50) return '基础还行，重点补主观题结构';
  return '需要回到课件过一遍主线';
}

/* 关键词高亮（题库搜索用：忽略大小写、保留原文大小写且不破坏 HTML 实体） */
function highlight(text, kw){
  const raw = String(text == null ? '' : text);
  const q = String(kw || '').trim();
  if (!q) return esc(raw);
  const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  let out = '', last = 0, m;
  while ((m = re.exec(raw)) !== null) {
    if (m.index > last) out += esc(raw.slice(last, m.index));
    out += `<mark class="hl">${esc(m[0])}</mark>`;
    last = m.index + m[0].length;
    if (!m[0].length) re.lastIndex++;
  }
  if (last < raw.length) out += esc(raw.slice(last));
  return out;
}
