/* ============================================================
   40 · 路由与外壳
   hash 路由 / 标签页 / 移动端底栏 / 顶栏进度条
   ============================================================ */
const TABS = [
  ['home', '首页', 'home'],
  ['exam', '模拟考', 'paper'],
  ['practice', '专项刷', 'target'],
  ['wrong', '错题本', 'wrong'],
  ['bank', '题库', 'search'],
  ['stats', '统计', 'chart']
];
/* 移动端底部 5 栏：题库用顶栏放大镜进入（搜索入口），保证 6 个功能都可达 */
const MOBILE_TABS = ['home', 'exam', 'practice', 'wrong', 'stats'];
const TAB_HREF = { home: '#home', exam: '#exam/new', practice: '#practice', wrong: '#wrong', bank: '#bank', stats: '#stats' };
const TAB_NAME = toMap(TABS.map(t => [t[0], t[1]]));

let PRAC = null;      // 专项刷会话
let EXAM = null;      // 模拟考会话（内存态）
let RES = null;       // 结果页会话（来自 DB.lastResult）
const UI = { resultTab: 'all', bank: null };

function navigate(path){
  if (location.hash === path) route();
  else location.hash = path;
}

function route(){
  const raw = (location.hash || '#home').replace(/^#\/?/, '');
  const [name, arg] = raw.split('/');
  const known = TABS.some(t => t[0] === name);
  const cur = known ? name : (name === 'result' ? 'result' : 'home');
  const tabCur = cur === 'result' ? 'exam' : cur;
  // 切离考场页时自动暂停计时并落盘剩余时间，避免后台倒计时误交卷
  if (cur !== 'exam' && EXAM && !EXAM.submitted) {
    if (typeof pauseExamTimer === 'function') pauseExamTimer(true);
  }
  renderTabs(tabCur);
  const app = $('#app');
  app.innerHTML = '';
  const v = el('div', 'fade-in');
  app.appendChild(v);
  try {
    if (cur === 'exam') screenExam(v, arg);
    else if (cur === 'result') screenResult(v);
    else if (cur === 'practice') screenPractice(v);
    else if (cur === 'wrong') screenWrong(v);
    else if (cur === 'bank') screenBank(v);
    else if (cur === 'stats') screenStats(v);
    else screenHome(v);
  } catch (err) {
    console.error(err);
    v.innerHTML = `<div class="card"><h2>页面出错了</h2>
      <p class="small muted" style="margin:8px 0 14px">${esc(err.message)}</p>
      <button class="btn sm" onclick="location.hash='#home'">回首页</button></div>`;
  }
  updateFab(cur);
  window.scrollTo({ top: 0 });
  document.title = '问律 · ' + (TAB_NAME[tabCur] || '期末刷题');
}

function renderTabs(cur){
  const due = dueList().length;
  $('#tabs').innerHTML = TABS.map(([k, label]) => {
    const pill = (k === 'wrong' && due) ? `<span class="pill">${due}</span>` : '';
    return `<a class="tab" href="${TAB_HREF[k]}" ${cur === k ? 'aria-current="page"' : ''}>${label}${pill}</a>`;
  }).join('');
  $('#mnav').innerHTML = MOBILE_TABS.map(k => {
    const t = TABS.find(x => x[0] === k);
    const dot = (k === 'wrong' && due) ? `<span class="dot">${due > 99 ? '99+' : due}</span>` : '';
    return `<a href="${TAB_HREF[k]}" ${cur === k ? 'aria-current="page"' : ''}>${ico(t[2], 20)}<span>${t[1]}</span>${dot}</a>`;
  }).join('');
}

/* 顶栏细进度条：答题时显示当前进度 */
function setProgress(ratio){
  const b = $('#pbar');
  if (!b) return;
  if (!ratio) { b.style.width = '0'; return; }
  b.style.width = Math.max(0, Math.min(1, ratio)) * 100 + '%';
}

function updateFab(cur){
  const fab = $('#sheetFab');
  const on = cur === 'exam' && EXAM && !EXAM.submitted;
  fab.hidden = !on;
  if (on) $('#sheetFabN').textContent = examAnswered() + '/' + EXAM.list.length;
}

/* 主题 / 皮肤 / 字号落地 */
function applyTheme(){
  const h = document.documentElement;
  h.dataset.theme = DB.cfg.theme || 'auto';
  h.dataset.skin = DB.cfg.skin || 'codex';
  h.dataset.fs = DB.cfg.fs || 'm';
  const t = DB.cfg.theme;
  const btn = $('#themeBtn');
  if (btn) btn.innerHTML = ico(t === 'dark' ? 'moon' : t === 'light' ? 'sun' : 'auto', 18);
}
