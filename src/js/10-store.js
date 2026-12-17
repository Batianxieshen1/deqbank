/* ============================================================
   10 · 存储层
   localStorage 单键存储，带 v1 / v2 → v3 迁移
   ============================================================ */
const KEY = 'deqbank_v3', KEY_V2 = 'deqbank_v2', KEY_V1 = 'deqbank_v1';
const DEFAULT_CFG = {
  minutes: 60,        // 模拟考限时（0 = 不限时）
  theme: 'auto',      // auto | light | dark
  skin: 'codex',      // codex（法典宣纸） | indigo（靛蓝极光）
  fs: 'm',            // 字号 s | m | l | xl
  goal: 30,           // 每日目标题数
  autoNext: false,    // 练习答对后自动下一题
  shuffle: false      // 练习时打乱选项顺序
};

const blank = () => ({
  v: 3,
  cfg: Object.assign({}, DEFAULT_CFG),
  q: {},              // no -> {s 作答次数, r 答对次数, flag 收藏, lastAt, seen, note}
  wrong: {},          // no -> {c 错误次数, t 最近错误时间, streak 连对, lv 间隔档位, due 下次复习}
  exam: {},           // set -> {best, at, n 次数, last 最近得分}
  days: {},           // 'YYYY-MM-DD' -> {n 完成题数, o 客观作答数, r 客观答对数}
  session: null,      // 未完成的模拟考
  prac: null,         // 未完成的专项刷会话
  lastResult: null,   // 最近一次交卷结果（刷新后可继续看）
  meta: { firstAt: 0, lastAt: 0 }
});

let DB = blank();
let NOSTORE = false;

function save(){
  try { localStorage.setItem(KEY, JSON.stringify(DB)); }
  catch (e) { NOSTORE = true; }
}

function normalize(o){
  const d = blank();
  if (!o || typeof o !== 'object') return d;
  d.cfg = Object.assign({}, DEFAULT_CFG, o.cfg || {});
  Object.entries(o.q || {}).forEach(([no, r]) => {
    if (!BY_NO.has(Number(no))) return;
    d.q[no] = { s: r.s || 0, r: r.r || 0, flag: !!r.flag, lastAt: r.lastAt || 0, seen: !!r.seen, note: r.note || '' };
    // 主观题自评（self 自评得分率、selfN 自评次数）必须一起带走，否则刷新后统计里的主观题数据会清零
    if (r.self != null) { d.q[no].self = r.self; d.q[no].selfN = r.selfN || 1; }
  });
  Object.entries(o.wrong || {}).forEach(([no, w]) => {
    if (!BY_NO.has(Number(no))) return;
    d.wrong[no] = { c: w.c || 1, t: w.t || Date.now(), streak: w.streak || 0, lv: w.lv || 0, due: w.due || Date.now() };
  });
  Object.entries(o.exam || {}).forEach(([s, b]) => {
    d.exam[s] = { best: b.best || 0, at: b.at || Date.now(), n: b.n || 1, last: b.last || 0 };
  });
  Object.entries(o.days || {}).forEach(([k, v]) => {
    d.days[k] = { n: v.n || 0, o: v.o != null ? v.o : (v.n || 0), r: v.r || 0 };
  });
  d.session = o.session || null;
  d.prac = o.prac || null;
  d.lastResult = o.lastResult || null;
  d.meta = Object.assign({ firstAt: Date.now(), lastAt: Date.now() }, o.meta || {});
  return d;
}

function fromV1(o){
  const d = blank();
  d.cfg = Object.assign({}, DEFAULT_CFG, (o && o.cfg) || {});
  Object.entries((o && o.wrong) || {}).forEach(([no, w]) => {
    if (!BY_NO.has(Number(no))) return;
    d.wrong[no] = { c: w.c || 1, t: w.t || Date.now(), streak: 0, lv: 0, due: Date.now() };
  });
  Object.keys((o && o.seen) || {}).forEach(no => {
    if (!BY_NO.has(Number(no))) return;
    d.q[no] = { s: 1, r: 0, flag: false, lastAt: Date.now(), seen: true, note: '' };
  });
  Object.entries((o && o.setBest) || {}).forEach(([set, b]) => {
    d.exam[set] = { best: b.score || 0, at: b.at || Date.now(), n: 1, last: b.score || 0 };
  });
  return d;
}

function load(){
  let raw = null;
  try { raw = localStorage.getItem(KEY); }
  catch (e) { NOSTORE = true; return 'blocked'; }
  if (!raw) {
    try { raw = localStorage.getItem(KEY_V2) || localStorage.getItem(KEY_V1); } catch (e) { /* 忽略 */ }
  }
  if (!raw) return 'fresh';
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return 'error';
    if (o.v === 3) { DB = normalize(o); return 'v3'; }
    if (o.v === 2) { DB = normalize(o); save(); return 'migrated'; }
    DB = normalize(fromV1(o)); save(); return 'migrated';
  } catch (e) {
    console.error('读取存档失败', e);
    return 'error';
  }
}

const loadState = load();
if (!DB.meta.firstAt) DB.meta.firstAt = Date.now();
DB.meta.lastAt = Date.now();

/* 题目记录的懒创建 */
function rec(no){
  return DB.q[no] || (DB.q[no] = { s: 0, r: 0, flag: false, lastAt: 0, seen: false, note: '' });
}
