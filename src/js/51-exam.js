/* ============================================================
   51 · 模拟考
   会话 / 计时 / 答题卡 / 交卷 / 结果页
   ============================================================ */
/* 试卷按真实考试的题型顺序排列：单选 → 多选 → 判断 → 名词解释 → 简答 → 案例 */
const TYPE_ORDER = { single: 0, multi: 1, tf: 2, term: 3, short: 4, case: 5 };
const examList = setNo => QS.filter(q => q.set === setNo)
  .sort((a, b) => (TYPE_ORDER[a.type] - TYPE_ORDER[b.type]) || (a.no - b.no));
const resQuestions = R => R.list.map(x => (typeof x === 'number' ? BY_NO.get(x) : x)).filter(Boolean);
function examAnswered(){
  if (!EXAM) return 0;
  return EXAM.list.filter(q => { const a = EXAM.ans[q.no]; return a != null && a !== ''; }).length;
}

function setCardHTML(s){
  const b = DB.exam[s];
  const state = !b ? '' : b.best >= 85 ? 'good' : b.best >= 60 ? 'mid' : 'low';
  const stateTxt = !b ? '' : b.best >= 85 ? '稳' : b.best >= 60 ? '及格' : '待补';
  return `<button class="set" data-act="startset" data-set="${s}">
    <div class="no"><span>第 ${s} 套</span>${b ? `<span class="state ${state}">${stateTxt}</span>` : ''}</div>
    <div class="val ${b ? '' : 'na'}">${b ? fmtScore(b.best) : '未做'}</div>
    <div class="meta">${b ? `做过 ${b.n} 次 · ${fmtAgo(b.at)}` : `${SET_SIZE} 题 · 100 分`}</div>
    ${b ? `<div class="ring-mini">${ringSVG(b.best / 100, 30, 4, 'var(--brand)')}</div>` : ''}
  </button>`;
}

function screenExam(root, arg){
  if (!arg || arg === 'new') return screenExamPicker(root);
  const setNo = Number(arg) || 1;
  if (EXAM && EXAM.set === setNo && !EXAM.submitted) {
    if (EXAM.autoPaused) resumeExamTimer();
    return renderExam(root);
  }
  const sess = DB.session;
  if (sess && sess.set === setNo) { restoreExam(sess); return renderExam(root); }
  if (sess && sess.set !== setNo) {
    screenExamPicker(root);
    confirmDialog({
      title: `放弃第 ${sess.set} 套？`,
      text: `第 ${sess.set} 套还有未完成的作答，开始第 ${setNo} 套会丢弃这些答案。`,
      ok: '放弃并开始', danger: true
    }).then(ok => {
      if (!ok) return;
      DB.session = null; save();
      startExam(setNo); renderExam($('#app'));
    });
    return;
  }
  startExam(setNo);
  renderExam(root);
}

function screenExamPicker(root){
  const sess = DB.session;
  const dist = TYPE_KEYS.map(k => {
    const m = QS.filter(q => q.type === k).reduce((a, q) => a + q.marks, 0) / SET_COUNT;
    return `${TYPE[k].n} ${Math.round(m)} 分`;
  }).join(' · ');
  root.innerHTML = `
    <div class="sect" style="margin-top:0">
      <h2>选一套模拟卷</h2>
      <span class="tiny muted">每套 ${SET_SIZE} 题 · 100 分 · ${DB.cfg.minutes ? '限时 ' + DB.cfg.minutes + ' 分钟' : '不限时'}</span>
    </div>
    <div class="sets">${Array.from({ length: SET_COUNT }, (_, i) => setCardHTML(i + 1)).join('')}</div>
    <div class="card tight" style="margin-top:14px">
      <div class="row between">
        <span class="small muted">${sess
          ? `第 ${sess.set} 套还有未完成的作答（已答 ${Object.keys(sess.ans || {}).length} 题）`
          : '没有未完成的作答'}</span>
        ${sess ? `<button class="btn sm" data-act="resume">${ico('play', 14)}<span>继续第 ${sess.set} 套</span></button>` : ''}
      </div>
      <div class="tiny muted" style="margin-top:10px">卷面题型与分值（对齐真实考试）：${dist}</div>
    </div>`;
}

/* ---------- 会话 ---------- */
function clearExamTimer(){ if (EXAM && EXAM.timer) { clearInterval(EXAM.timer); EXAM.timer = null; } }

function ensureExamInterval(){
  if (!EXAM || EXAM.submitted || EXAM.paused || EXAM.autoPaused) return;
  if ((DB.cfg.minutes || 0) <= 0 || EXAM.left <= 0) return;
  if (!EXAM.timer) EXAM.timer = setInterval(tick, 1000);
}

function pauseExamTimer(auto){
  if (!EXAM || EXAM.submitted) return;
  clearExamTimer();
  if (auto) {
    if (!EXAM.paused) EXAM.autoPaused = true;
  } else {
    EXAM.paused = true;
    EXAM.autoPaused = false;
  }
  persistExam();
}

function resumeExamTimer(){
  if (!EXAM || EXAM.submitted) return;
  EXAM.paused = false;
  EXAM.autoPaused = false;
  ensureExamInterval();
}

function toggleExamPause(){
  if (!EXAM || EXAM.submitted || (DB.cfg.minutes || 0) <= 0) return;
  if (EXAM.paused) {
    resumeExamTimer();
    toast('已继续计时');
  } else {
    pauseExamTimer(false);
    toast('考试已暂停');
  }
  renderExam($('#app'));
}

function startExam(setNo){
  clearExamTimer();
  EXAM = {
    set: setNo, idx: 0, ans: {}, mark: {}, t0: Date.now(),
    left: (DB.cfg.minutes || 0) * 60, submitted: false,
    paused: false, autoPaused: false, ticks: 0,
    selfEval: {}, selfRec: {}, list: examList(setNo), timer: null, dur: 0
  };
  persistExam();
  ensureExamInterval();
}

function restoreExam(s){
  clearExamTimer();
  EXAM = {
    set: s.set, idx: s.idx || 0, ans: s.ans || {}, mark: s.mark || {}, t0: s.t0 || Date.now(),
    left: s.left != null ? s.left : (DB.cfg.minutes || 0) * 60, submitted: false,
    paused: false, autoPaused: false, ticks: 0,
    selfEval: {}, selfRec: {},
    list: examList(s.set), timer: null, dur: 0, resumed: true
  };
  ensureExamInterval();
}

function tick(){
  if (!EXAM || EXAM.submitted || EXAM.paused || EXAM.autoPaused) return;
  EXAM.left--;
  EXAM.ticks = (EXAM.ticks || 0) + 1;
  const c = $('#clock');
  if (c) {
    const s = c.querySelector('span');
    if (s) s.textContent = fmtClock(EXAM.left);
    c.classList.toggle('low', EXAM.left < 300);
  }
  if (EXAM.ticks % 10 === 0) persistExam();
  if (EXAM.left <= 0) { clearExamTimer(); submitExam(true); }
}

function persistExam(){
  if (!EXAM || EXAM.submitted) return;
  DB.session = { set: EXAM.set, idx: EXAM.idx, ans: EXAM.ans, mark: EXAM.mark, left: Math.max(0, EXAM.left), t0: EXAM.t0 };
  save();
}

/* ---------- 渲染 ---------- */
function renderExam(root){
  const q = EXAM.list[EXAM.idx], total = EXAM.list.length;
  const answered = examAnswered();
  const limited = (DB.cfg.minutes || 0) > 0;
  const animate = EXAM._lastIdx !== EXAM.idx;
  EXAM._lastIdx = EXAM.idx;
  const flagged = rec(q.no).flag;

  root.innerHTML = `
    <div class="exam-top">
      <div class="left">
        <span class="badge solid">第 ${EXAM.set} 套</span>
        <span class="tiny muted" id="ansCount">已答 ${answered}/${total}</span>
      </div>
      <div class="right">
        <span class="clock ${limited ? (EXAM.paused ? 'paused' : EXAM.left < 300 ? 'low' : '') : 'free'}" id="clock">
          ${ico('clock', 15)}<span>${limited ? fmtClock(EXAM.left) : '不限时'}</span>
        </span>
        ${limited ? `<button class="btn sm" data-act="pause" title="暂停/继续计时（P）">${ico(EXAM.paused ? 'play' : 'pause', 14)}<span>${EXAM.paused ? '继续' : '暂停'}</span></button>` : ''}
        <button class="btn sm" data-act="submit">${ico('check', 15)}<span>交卷</span></button>
      </div>
    </div>

    ${EXAM.paused ? `<div class="card pause-card">
      <div class="p-ic">${ico('pause', 24)}</div>
      <h2>模拟考已暂停</h2>
      <p>第 ${EXAM.set} 套 · 剩余 ${fmtClock(EXAM.left)} · 已答 ${answered}/${total} 题。当前题目已收起，点击下方按钮继续作答与计时。</p>
      <div class="row" style="margin-top:8px">
        <button class="btn primary" data-act="pause">${ico('play', 16)}<span>继续答题</span></button>
        <button class="btn" data-act="submit">${ico('check', 15)}<span>直接交卷</span></button>
      </div>
    </div>` : `<div class="exam">
      <div class="card qcard ${animate ? 'slide-in' : ''}" id="qcard">
        <div class="qhead">
          <div class="qmeta">
            <span class="badge" style="background:color-mix(in srgb,${TYPE[q.type].c} 14%,transparent);color:${TYPE[q.type].c}">${TYPE[q.type].n}</span>
            <span class="badge gray">${q.marks} 分</span>
            <span class="ttag" style="--c:${TOPIC_COLOR[q.topic]}">${TOPIC_NAME[q.topic]}</span>
            <span class="tiny muted">题库 #${q.no}</span>
          </div>
          <div class="qtools">
            <button class="iconbtn sm ${flagged ? 'on' : ''}" data-act="flag" data-no="${q.no}" title="收藏（F）" aria-label="收藏">${ico('star', 15)}</button>
            <button class="iconbtn sm ${EXAM.mark[q.no] ? 'on' : ''}" data-act="mark" title="标记不确定（M）" aria-label="标记不确定">${ico('flag', 15)}</button>
          </div>
        </div>
        <div class="qno">第 <span class="i">${EXAM.idx + 1}</span> / ${total} 题</div>
        <div class="qtext">${formatQText(q)}</div>
        <div id="qbody"></div>
        <div class="qactions">
          <button class="btn sm" data-act="qprev" ${EXAM.idx === 0 ? 'disabled' : ''}>${ico('left', 15)}<span>上一题</span></button>
          <div class="qnav">
            <button class="btn sm subtle" data-act="nextblank">${ico('target', 15)}<span>下一个未答</span></button>
            <button class="btn primary sm" data-act="qnext"><span>${EXAM.idx === total - 1 ? '交卷' : '下一题'}</span>${ico('right', 15)}</button>
          </div>
        </div>
        <div class="hintbar">
          <span><span class="kbd">1</span>–<span class="kbd">9</span> 选选项</span>
          <span><span class="kbd">←</span><span class="kbd">→</span> 切题</span>
          <span><span class="kbd">Enter</span> 下一题</span>
          <span><span class="kbd">F</span> 收藏</span>
          <span><span class="kbd">M</span> 标记</span>
          ${limited ? '<span><span class="kbd">P</span> 暂停</span>' : ''}
        </div>
      </div>
      <aside class="sheet-aside"><div class="sheetbox js-sheetbox" id="sheetAside"></div></aside>
    </div>`}`;

  if (!EXAM.paused) {
    mountQuestionBody(root.querySelector('#qbody'), q, 'exam');
    paintSheets(root);
  }
  setProgress((EXAM.idx + 1) / total);
  updateFab('exam');
}

function sheetButtonsHTML(items){
  return items.map(({ q: qq, i }) => {
    const a = EXAM.ans[qq.no];
    const done = a != null && a !== '';
    return `<button type="button" data-act="jump" data-i="${i}" class="${i === EXAM.idx ? 'cur' : ''} ${done ? 'done' : ''} ${EXAM.mark[qq.no] ? 'mark' : ''}" aria-label="第 ${i + 1} 题">${i + 1}</button>`;
  }).join('');
}

function paintSheets(root){
  if (!EXAM) return;
  const total = EXAM.list.length, ansd = examAnswered();
  const objItems = [], subItems = [];
  let objMarks = 0, subMarks = 0;
  EXAM.list.forEach((qq, i) => {
    if (isObj(qq)) { objItems.push({ q: qq, i }); objMarks += qq.marks || 0; }
    else { subItems.push({ q: qq, i }); subMarks += qq.marks || 0; }
  });
  const objDone = objItems.filter(({ q: qq }) => { const a = EXAM.ans[qq.no]; return a != null && a !== ''; }).length;
  const subDone = subItems.filter(({ q: qq }) => { const a = EXAM.ans[qq.no]; return a != null && a !== ''; }).length;

  const html = `
    ${objItems.length ? `<div class="sheet-grp">
      <div class="sheet-grp-title"><span>客观题 · ${objMarks} 分</span><span class="mono">${objDone}/${objItems.length}</span></div>
      <div class="grid">${sheetButtonsHTML(objItems)}</div>
    </div>` : ''}
    ${subItems.length ? `<div class="sheet-grp">
      <div class="sheet-grp-title"><span>主观题 · ${subMarks} 分</span><span class="mono">${subDone}/${subItems.length}</span></div>
      <div class="grid">${sheetButtonsHTML(subItems)}</div>
    </div>` : ''}
    <div class="legend">
      <span><i style="background:var(--brand)"></i>当前</span>
      <span><i style="background:var(--brand-soft);border:1px solid var(--brand)"></i>已答</span>
      <span><i style="background:var(--gold)"></i>标记</span>
      <span><i style="background:var(--card);border:1px solid var(--line)"></i>未答</span>
    </div>
    <button type="button" class="btn sm block" style="margin-top:12px" data-act="submit">交卷</button>`;
  $$('.js-sheetbox', root || document).forEach(box => {
    const head = box.dataset.noHead === '1' ? '' : `<h3><span>答题卡</span><span class="mono">${ansd}/${total}</span></h3>`;
    box.innerHTML = head + html;
  });
}

function refreshExamMeta(){
  const total = EXAM.list.length, ansd = examAnswered();
  const c = $('#ansCount');
  if (c) c.textContent = `已答 ${ansd}/${total}`;
  const f = $('#sheetFabN');
  if (f) f.textContent = ansd + '/' + total;
  paintSheets(document);
}

/* ---------- 交卷 ---------- */
async function submitExam(auto){
  if (!EXAM || EXAM.submitted) return;
  const un = EXAM.list.filter(q => { const a = EXAM.ans[q.no]; return a == null || a === ''; }).length;
  const mk = Object.keys(EXAM.mark || {}).length;
  if (!auto && (un || mk)) {
    const ok = await confirmDialog({
      title: '现在交卷？',
      text: (un ? `还有 ${un} 题没作答。` : '') + (mk ? `有 ${mk} 题标记了不确定。` : '')
        + '交卷后客观题自动判分，主观题对照参考答案自评。',
      ok: '交卷', cancel: '再检查一下'
    });
    if (!ok) return;
  }
  clearExamTimer();
  EXAM.submitted = true;
  EXAM.dur = Math.max(1, Math.round((Date.now() - EXAM.t0) / 60000));
  DB.session = null;
  EXAM.list.forEach(q => { if (isObj(q)) recordAnswer(q.no, grade(q, EXAM.ans[q.no])); });

  const t = examTotals(EXAM);
  const prev = DB.exam[EXAM.set];
  DB.exam[EXAM.set] = {
    best: Math.max(prev ? prev.best : 0, t.total),
    at: Date.now(),
    n: (prev ? prev.n : 0) + 1,
    last: t.total
  };
  RES = {
    set: EXAM.set, at: Date.now(), dur: EXAM.dur,
    ans: EXAM.ans, mark: EXAM.mark, selfEval: {}, selfRec: {},
    list: EXAM.list.map(q => q.no)
  };
  DB.lastResult = RES;
  save();
  if (auto) toast('时间到，已自动交卷', 'ok');
  navigate('#result');
}

function examTotals(R){
  const list = resQuestions(R);
  let objGot = 0, objMax = 0, subGot = 0, subMax = 0;
  const byType = {};
  list.forEach(q => {
    const t = TYPE[q.type].n;
    byType[t] = byType[t] || { got: 0, max: 0 };
    byType[t].max += q.marks;
    if (isObj(q)) {
      objMax += q.marks;
      if (grade(q, R.ans[q.no])) { objGot += q.marks; byType[t].got += q.marks; }
    } else {
      subMax += q.marks;
      const picked = R.selfEval[q.no];
      if (picked && picked.length) { const s = selfScore(q, picked); subGot += s; byType[t].got += s; }
    }
  });
  return { objGot, objMax, subGot, subMax, total: Math.round((objGot + subGot) * 10) / 10, byType };
}

/* ---------- 结果页 ---------- */
function screenResult(root){
  if (!RES) RES = DB.lastResult;
  if (!RES) { navigate('#home'); return; }
  const t = examTotals(RES);
  const best = DB.exam[RES.set];
  const tab = UI.resultTab || 'all';

  root.innerHTML = `
    <div class="card">
      <div class="scorehead">
        <div class="ring">${ringSVG(t.total / 100, 132, 10, t.total >= 60 ? 'var(--ok)' : 'var(--brand)')}<div class="val">${t.total.toFixed(0)}<small>分</small></div></div>
        <div style="min-width:0">
          <div class="row tight">
            <span class="badge solid">第 ${RES.set} 套</span>
            <span class="badge gray">用时 ${RES.dur} 分钟</span>
            <span class="badge ${t.total >= 60 ? 'ok' : 'bad'}" id="bestBadge">最佳 ${best ? best.best.toFixed(1) : '—'}</span>
          </div>
          <h2 class="verdict" id="verdict">${verdict(t.total)}</h2>
          <div class="small muted" id="subline">客观 ${t.objGot}/${t.objMax} 自动判 · 主观 ${t.subGot.toFixed(1)}/${t.subMax} 自评</div>
          <div class="bars" id="barsBox">
            ${Object.entries(t.byType).map(([k, v]) => `
              <div class="bar-row"><span class="muted">${k}</span>
                <div class="bar"><i style="width:${v.max ? v.got / v.max * 100 : 0}%"></i></div>
                <span class="mono tiny">${v.got.toFixed(1)}/${v.max}</span></div>`).join('')}
          </div>
        </div>
      </div>
      <div class="divider"></div>
      <div class="row between">
        <div class="tabs-mini">
          <button class="chip" data-act="rtab" data-tab="all" aria-pressed="${tab === 'all'}">全部 ${RES.list.length}</button>
          <button class="chip" data-act="rtab" data-tab="wrong" aria-pressed="${tab === 'wrong'}">只看错题</button>
          <button class="chip" data-act="rtab" data-tab="subj" aria-pressed="${tab === 'subj'}">主观题自评</button>
          <button class="chip" data-act="rtab" data-tab="mark" aria-pressed="${tab === 'mark'}">标记</button>
        </div>
        <div class="row tight">
          <button class="btn sm" data-act="home">返回首页</button>
          <button class="btn primary sm" data-act="again">${ico('refresh', 15)}<span>再做一次</span></button>
        </div>
      </div>
      <div class="tiny muted" style="margin-top:10px">主观题往下逐题勾选你实际写到的给分点，分数实时更新；「最佳成绩」= 客观题得分 + 当前自评。</div>
    </div>
    <div id="reviewList" style="margin-top:14px"></div>`;
  renderReviewList(root.querySelector('#reviewList'), tab);
}

function refreshResultNumbers(){
  const t = examTotals(RES);
  const prev = DB.exam[RES.set] || { best: 0, n: 1, at: Date.now() };
  const improved = t.total > prev.best;
  DB.exam[RES.set] = {
    best: Math.max(prev.best, t.total),
    at: improved ? Date.now() : prev.at,
    n: prev.n || 1,
    last: t.total
  };
  DB.lastResult = RES;
  save();

  const ring = $('.scorehead .ring');
  if (ring) ring.innerHTML = ringSVG(t.total / 100, 132, 10, t.total >= 60 ? 'var(--ok)' : 'var(--brand)')
    + `<div class="val">${t.total.toFixed(0)}<small>分</small></div>`;
  const sub = $('#subline');
  if (sub) sub.textContent = `客观 ${t.objGot}/${t.objMax} 自动判 · 主观 ${t.subGot.toFixed(1)}/${t.subMax} 自评`;
  const bars = $('#barsBox');
  if (bars) bars.innerHTML = Object.entries(t.byType).map(([k, v]) => `
    <div class="bar-row"><span class="muted">${k}</span>
      <div class="bar"><i style="width:${v.max ? v.got / v.max * 100 : 0}%"></i></div>
      <span class="mono tiny">${v.got.toFixed(1)}/${v.max}</span></div>`).join('');
  const vd = $('#verdict');
  if (vd) vd.textContent = verdict(t.total);
  const bb = $('#bestBadge');
  if (bb) {
    const b = DB.exam[RES.set];
    bb.textContent = '最佳 ' + (b ? b.best.toFixed(1) : '—');
    bb.className = 'badge ' + (t.total >= 60 ? 'ok' : 'bad');
  }
  return t;
}

function renderReviewList(box, tab){
  box.innerHTML = '';
  const all = resQuestions(RES);
  const posOf = new Map(all.map((q, i) => [q.no, i + 1]));   // 试卷题号（按题型顺序）
  const list = all.filter(q => {
    if (tab === 'wrong') return isObj(q) && !grade(q, RES.ans[q.no]);
    if (tab === 'subj') return !isObj(q);
    if (tab === 'mark') return !!RES.mark[q.no];
    return true;
  });
  if (!list.length) {
    box.innerHTML = `<div class="card"><div class="empty">${ico('check', 44)}<div>这一类没有题目</div></div></div>`;
    return;
  }
  list.forEach(q => {
    const d = el('details', 'qrow');
    if (isObj(q)) {
      const ok = grade(q, RES.ans[q.no]);
      const mine = RES.ans[q.no];
      const myTxt = mine == null ? '未答' : (q.type === 'tf' ? mine : (Array.isArray(mine) ? mine.slice().sort().join('') : mine));
      d.innerHTML = `<summary><span class="chev">${ico('right', 14)}</span>
        <div class="grow">
          <div class="row tight">
            <span class="badge ${ok ? 'ok' : 'bad'}">${ok ? '对' : '错'}</span>
            <span class="ttag" style="--c:${TOPIC_COLOR[q.topic]}">${TOPIC_NAME[q.topic]}</span>
            <span class="tiny muted">第 ${posOf.get(q.no) || q.no} 题 · ${TYPE[q.type].n} ${q.marks}分 · 你选 ${esc(myTxt)}</span>
          </div>
          <div class="t">${esc(q.text)}</div>
        </div></summary>
        <div class="body">
          ${optsOf(q, false).map(o => {
            const right = q.type === 'tf' ? q.ans === o.k : q.ans.includes(o.k);
            const picked = q.type === 'tf' ? mine === o.k : (Array.isArray(mine) && mine.includes(o.k));
            const cls = right ? 'right' : (picked ? 'wrong' : '');
            return `<div class="optline ${cls}"><span class="k">${esc(o.k)}</span>
              <span class="t">${esc(o.t)}</span>
              ${right ? '<span class="mark-pick ok">正确</span>' : ''}
              ${picked && !right ? '<span class="mark-pick err">你选的</span>' : ''}</div>`;
          }).join('')}
          ${q.expl ? `<div class="refbox" style="margin-top:10px"><div class="lbl">解析</div>${esc(q.expl)}</div>` : ''}
        </div>`;
    } else {
      const picked = RES.selfEval[q.no] || (RES.selfEval[q.no] = []);
      const got = selfScore(q, picked);
      const mine = RES.ans[q.no];
      d.innerHTML = `<summary><span class="chev">${ico('right', 14)}</span>
        <div class="grow">
          <div class="row tight">
            <span class="badge ${got > 0 ? 'ok' : 'gray'}">${got.toFixed(1)}/${q.marks}</span>
            <span class="ttag" style="--c:${TOPIC_COLOR[q.topic]}">${TOPIC_NAME[q.topic]}</span>
            <span class="tiny muted">第 ${posOf.get(q.no) || q.no} 题 · ${TYPE[q.type].n}</span>
          </div>
          <div class="t">${esc(q.text)}</div>
        </div></summary>
        <div class="body">
          ${mine && typeof mine === 'string' && mine.trim()
            ? `<div class="card flat tight" style="margin-top:10px"><div class="tiny muted" style="margin-bottom:4px">我写的</div>
               <div class="small" style="white-space:pre-wrap">${esc(mine)}</div></div>` : ''}
          <div class="refbox"><div class="lbl">参考答案 · 勾选你实际写到的点</div>${esc(q.ref).replace(/\n/g, '<br>')}</div>
          <div class="points" data-p="${q.no}"></div>
        </div>`;
      box.appendChild(d);
      const pb = d.querySelector('[data-p]');
      const pts = buildPoints(q, picked, () => {
        const r = applySelfEval(q, picked, RES);
        const sum = d.querySelector('summary .badge');
        sum.textContent = r.got.toFixed(1) + '/' + q.marks;
        sum.className = 'badge ' + (r.got > 0 ? 'ok' : 'gray');
        refreshResultNumbers();
      });
      if (pb) pb.replaceWith(pts);
      return;
    }
    box.appendChild(d);
  });
}
