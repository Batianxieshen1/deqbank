"use strict";
/* ============================================================
   00 · 数据层
   题库加载 / 索引 / 常量 / 图标
   ============================================================ */
const BANK = (() => {
  const node = document.getElementById('bank');
  if (!node) return null;
  try { return JSON.parse(node.textContent); } catch (e) { console.error('题库解析失败', e); return null; }
})();

const QS = BANK ? BANK.qs : [];
const BY_NO = new Map(QS.map(q => [q.no, q]));
const TOPICS = BANK ? BANK.topics : [];
const TOPIC_NAME = toMap(TOPICS.map(t => [t.k, t.n]));
const TOPIC_COLOR = { A: 'var(--tA)', B: 'var(--tB)', C: 'var(--tC)', D: 'var(--tD)', E: 'var(--tE)', F: 'var(--tF)' };
const SET_COUNT = BANK ? BANK.sets : 0;
const TOTAL_Q = QS.length;
const TOTAL_MARKS = QS.reduce((a, q) => a + (q.marks || 0), 0);
const SET_SIZE = SET_COUNT ? Math.round(TOTAL_Q / SET_COUNT) : 0;

const TYPE = {
  single: { n: '单选', c: 'var(--brand)' },
  multi:  { n: '多选', c: 'var(--tE)' },
  tf:     { n: '判断', c: 'var(--ok)' },
  term:   { n: '名词解释', c: 'var(--tB)' },
  short:  { n: '简答', c: 'var(--warn)' },
  case:   { n: '案例', c: 'var(--bad)' }
};
const TYPE_KEYS = Object.keys(TYPE);
const isObj = q => q.type === 'single' || q.type === 'multi' || q.type === 'tf';
const objCount = () => QS.filter(isObj).length;
const subjCount = () => TOTAL_Q - objCount();

const DAY = 86400000;
const IV = [1, 3, 7];                 // 错题复习间隔（天），连对 3 次出列
const OUT_STREAK = 3;

/* ---------- 图标（24×24 线性图标，统一 currentColor） ---------- */
const ICON = {
  home: '<path d="M3.5 10.6 12 3.6l8.5 7"/><path d="M5.5 9.2V20h13V9.2"/><path d="M9.8 20v-5.6h4.4V20"/>',
  paper: '<path d="M6.5 3.5h7.2L18 7.8v12.7H6.5z"/><path d="M13.5 3.5v4.5H18"/><path d="M9.2 12.5h5.6M9.2 16h3.8"/>',
  target: '<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r="1.1" fill="currentColor"/>',
  wrong: '<path d="M4.5 5.2A2.2 2.2 0 0 1 6.7 3h12.8v14.5H6.7a2.2 2.2 0 0 0-2.2 2.2z"/><path d="M4.5 19.7a2.2 2.2 0 0 0 2.2 2.3h12.8v-4.5"/><path d="m9.6 8 4.2 4.2m0-4.2L9.6 12.2"/>',
  search: '<circle cx="11" cy="11" r="6.4"/><path d="m20 20-4.4-4.4"/>',
  chart: '<path d="M5 20v-6M10.5 20V8M16 20v-9"/><path d="M3.5 20h17"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/>',
  moon: '<path d="M20.2 14.3A8.4 8.4 0 1 1 9.7 3.8a6.6 6.6 0 0 0 10.5 10.5z"/>',
  auto: '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M8.5 20h7M12 16.5V20"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
  star: '<path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.8l5.9-.8z"/>',
  check: '<path d="m4.8 12.6 4.7 4.7L19.2 7.4"/>',
  x: '<path d="M6.2 6.2 17.8 17.8M17.8 6.2 6.2 17.8"/>',
  right: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  left: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
  down: '<path d="m6 9.5 6 6 6-6"/>',
  up: '<path d="m6 14.5 6-6 6 6"/>',
  clock: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.2v5l3.2 2"/>',
  flag: '<path d="M5.5 21V4.2M5.5 5h11.8l-2 3.6 2 3.6H5.5"/>',
  bookmark: '<path d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/>',
  download: '<path d="M12 3.8v11.4M7.6 11l4.4 4.4 4.4-4.4M4.5 20h15"/>',
  upload: '<path d="M12 15.2V3.8M7.6 8.2 12 3.8l4.4 4.4M4.5 20h15"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.9 12.5h9.2L17.5 7"/>',
  note: '<path d="M4.5 19.5h4L19 9l-4-4L4.5 15.5z"/><path d="m13.8 6.2 4 4"/>',
  printer: '<path d="M7.5 9V4h9v5"/><path d="M7.5 17.5H5.8a2 2 0 0 1-2-2v-4a2.8 2.8 0 0 1 2.8-2.8h10.8A2.8 2.8 0 0 1 20.2 11.5v4a2 2 0 0 1-2 2h-1.7"/><path d="M7.5 14h9v6h-9z"/>',
  keyboard: '<rect x="2.8" y="6.2" width="18.4" height="11.6" rx="2.4"/><path d="M6.6 10h.01M10 10h.01M13.4 10h.01M16.8 10h.01M6.6 13.4h.01M16.8 13.4h.01M9.4 16.4h5.2"/>',
  flame: '<path d="M12 3.2c.9 3.2 4.4 4.6 4.4 9a4.4 4.4 0 0 1-8.8 0c0-1.9.9-3 1.9-4 .3 1.5 1 2.3 1.8 2.6C11.2 8.4 11.2 5.6 12 3.2z"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20.2 4.2v4.6h-4.6"/>',
  play: '<path d="M7.5 4.8v14.4l11.5-7.2z"/>',
  pause: '<rect x="6.2" y="4.8" width="4" height="14.4" rx="1"/><rect x="13.8" y="4.8" width="4" height="14.4" rx="1"/>',
  eye: '<path d="M2.6 12S6 5.8 12 5.8 21.4 12 21.4 12 18 18.2 12 18.2 2.6 12 2.6 12z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 10.6a2.8 2.8 0 0 0 3.8 3.8"/><path d="M9.5 5.9A9.6 9.6 0 0 1 12 5.8c6 0 9.4 6.2 9.4 6.2a16.5 16.5 0 0 1-3.3 4.2"/><path d="M6.4 6.4A16.8 16.8 0 0 0 2.6 12s3.4 6.2 9.4 6.2c1.2 0 2.4-.2 3.4-.6"/>',
  filter: '<path d="M4 5.5h16l-6.2 7.2v5.8l-3.6 1.8v-7.6z"/>',
  info: '<circle cx="12" cy="12" r="8.2"/><path d="M12 11v5.2M12 7.9h.01"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  book: '<path d="M4.5 5.2A2.2 2.2 0 0 1 6.7 3h12.8v14.5H6.7a2.2 2.2 0 0 0-2.2 2.2z"/><path d="M4.5 19.7a2.2 2.2 0 0 0 2.2 2.3h12.8v-4.5"/>',
  scale: '<path d="M12 4.5v15M7 19.5h10M6.5 8h11"/><path d="M6.5 8 3.8 13.5h5.4zM17.5 8l-2.7 5.5h5.4z"/>',
  zap: '<path d="M13.2 3 5.5 13.5h5.6L9.8 21l8-10.8h-5.8z"/>',
  layers: '<path d="m12 3.5 8.5 4.6-8.5 4.6-8.5-4.6z"/><path d="m3.5 12.4 8.5 4.6 8.5-4.6"/>',
  award: '<circle cx="12" cy="9" r="5.5"/><path d="m8.5 13.6-1.3 7 4.8-2.6 4.8 2.6-1.3-7"/>',
  help: '<circle cx="12" cy="12" r="8.2"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5M12 16.6h.01"/>',
  arrow: '<path d="M4.5 12h14M13.5 6l6 6-6 6"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>',
  pin: '<path d="M9 4.5h6l-.8 5.2 3 3.3H6.8l3-3.3z"/><path d="M12 13v6.5"/>',
  shuffle: '<path d="M3.5 7h3.2l8.6 10h5.2M3.5 17h3.2l2.6-3M14.5 7h6.1M17.8 4.2 20.5 7l-2.7 2.8M17.8 14.2 20.5 17l-2.7 2.8"/>'
};
const ico = (n, s = 18) =>
  `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n] || ''}</svg>`;
