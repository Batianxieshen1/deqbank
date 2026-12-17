/* ============================================================
   52 · 专项刷
   筛题 / 会话（可续做）/ 即时反馈 / 本轮小结
   ============================================================ */
let pracSaveTimer = null;
function persistPrac(){
  if (!PRAC) return;
  DB.prac = PRAC;
  clearTimeout(pracSaveTimer);
  pracSaveTimer = setTimeout(save, 300);
}

function startPractice(nos, title){
  clearShuffle();
  PRAC = { list: nos, pos: 0, ans: {}, text: {}, eval: {}, shown: {}, selfRec: {}, title: title || '专项刷', at: Date.now() };
  persistPrac();
  navigate('#practice');
}

function screenPractice(root){
  if (!PRAC) {
    if (UI.pracDone) { const d = UI.pracDone; UI.pracDone = null; return renderPracticeDone(root, d); }
    return practiceSetup(root);
  }
  renderPractice(root);
}

function practiceSetup(root){
  const prev = DB.prac;
  const st = { types: new Set(TYPE_KEYS), topics: new Set(TOPICS.map(t => t.k)), scope: 'all', order: 'random' };
  const typeChips = TYPE_KEYS.map(t =>
    `<button class="chip" data-f="type" data-v="${t}" aria-pressed="true">${TYPE[t].n}<span class="n">${QS.filter(q => q.type === t).length}</span></button>`
  ).join('');
  const topicChips = TOPICS.map(t =>
    `<button class="chip" data-f="topic" data-v="${t.k}" aria-pressed="true"><span class="ttag" style="--c:${TOPIC_COLOR[t.k]}">${esc(t.n)}</span><span class="n">${t.c}</span></button>`
  ).join('');
  const scopes = [
    ['all', '全部'], ['new', '没做过'],
    ['wrong', `错题 ${wrongCount()}`], ['due', `待复习 ${dueList().length}`], ['flag', `收藏 ${flagList().length}`]
  ].map(([v, l]) => `<button data-f="scope" data-v="${v}" aria-pressed="${v === 'all'}">${l}</button>`).join('');
  const orders = [['random', '随机'], ['seq', '按原卷顺序']]
    .map(([v, l]) => `<button data-f="order" data-v="${v}" aria-pressed="${v === 'random'}">${l}</button>`).join('');

  root.innerHTML = `
    ${prev ? `<div class="card tight" style="margin-bottom:14px">
      <div class="row between">
        <div>
          <b class="small">上次练习：${esc(prev.title || '专项刷')}</b>
          <div class="tiny muted">进度 ${(prev.pos || 0) + 1}/${prev.list.length} · ${fmtAgo(prev.at)}</div>
        </div>
        <div class="row tight">
          <button class="btn sm" data-act="pdiscard">丢弃</button>
          <button class="btn sm primary" data-act="presume">${ico('play', 14)}<span>继续</span></button>
        </div>
      </div>
    </div>` : ''}

    <div class="card">
      <h2 style="font-size:1.05rem">专项刷题</h2>
      <p class="small muted" style="margin:4px 0 18px">按条件筛题，逐题作答即时反馈。做错的题自动进错题本并排期复习。</p>

      <div class="field" style="margin-bottom:16px"><label>题型</label><div class="row" id="ftype">${typeChips}</div></div>
      <div class="field" style="margin-bottom:16px"><label>章节</label><div class="row" id="ftopic">${topicChips}</div></div>
      <div class="field" style="margin-bottom:16px"><label>范围</label><div class="seg" id="fscope">${scopes}</div></div>
      <div class="field" style="margin-bottom:16px"><label>顺序</label><div class="seg" id="forder">${orders}</div></div>

      <div class="row" style="gap:20px">
        <label class="switch"><input type="checkbox" id="fAuto" ${DB.cfg.autoNext ? 'checked' : ''}><span>答对自动下一题</span></label>
        <label class="switch"><input type="checkbox" id="fShuffle" ${DB.cfg.shuffle ? 'checked' : ''}><span>打乱选项顺序</span></label>
      </div>

      <div class="divider"></div>
      <div class="between">
        <span class="small muted" id="pcnt">—</span>
        <button class="btn primary" data-act="pstart">${ico('play', 15)}<span>开始刷题</span></button>
      </div>
    </div>`;

  const pick = () => {
    let list = QS.filter(q => st.types.has(q.type) && st.topics.has(q.topic));
    if (st.scope === 'wrong') list = list.filter(q => DB.wrong[q.no]);
    if (st.scope === 'due') list = list.filter(q => DB.wrong[q.no] && (DB.wrong[q.no].due || 0) <= Date.now());
    if (st.scope === 'flag') list = list.filter(q => rec(q.no).flag);
    if (st.scope === 'new') list = list.filter(q => !DB.q[q.no] || (!DB.q[q.no].seen && DB.q[q.no].s === 0));
    return list;
  };
  const syncAll = () => {
    ['#ftype', '#ftopic'].forEach(sel => {
      const els = [...root.querySelectorAll(`${sel} .chip`)];
      const all = els.length > 0 && els.every(e => e.getAttribute('aria-pressed') === 'true');
      els.forEach(e => e.classList.toggle('all', all));
    });
  };
  const refresh = () => {
    const n = pick().length;
    const c = root.querySelector('#pcnt');
    if (c) c.textContent = `符合条件 ${n} 题`;
    const b = root.querySelector('[data-act="pstart"]');
    if (b) b.disabled = !n;
    syncAll();
  };
  refresh();

  root.querySelectorAll('[data-f]').forEach(b => {
    b.onclick = () => {
      const f = b.dataset.f, v = b.dataset.v;
      if (f === 'scope' || f === 'order') {
        st[f] = v;
        root.querySelectorAll(`[data-f="${f}"]`).forEach(x => x.setAttribute('aria-pressed', x === b));
      } else {
        const set = f === 'type' ? st.types : st.topics;
        if (set.has(v)) set.delete(v); else set.add(v);
        b.setAttribute('aria-pressed', set.has(v));
      }
      refresh();
    };
  });
  const auto = root.querySelector('#fAuto'), shuf = root.querySelector('#fShuffle');
  if (auto) auto.onchange = () => { DB.cfg.autoNext = auto.checked; save(); };
  if (shuf) shuf.onchange = () => { DB.cfg.shuffle = shuf.checked; save(); clearShuffle(); };

  const startBtn = root.querySelector('[data-act="pstart"]');
  if (startBtn) startBtn.onclick = () => {
    const list = pick();
    if (!list.length) return toast('这个条件下没有题', 'bad');
    const nos = list.map(q => q.no);
    if (st.order === 'random') {
      for (let i = nos.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [nos[i], nos[j]] = [nos[j], nos[i]]; }
    }
    startPractice(nos, '专项刷题');
  };
}

function renderPractice(root){
  const no = PRAC.list[PRAC.pos], q = BY_NO.get(no), total = PRAC.list.length;
  const shown = !!PRAC.shown[no];
  const seen = PRAC.list.filter(n => PRAC.shown[n]).length;
  const animate = PRAC._lastPos !== PRAC.pos;
  PRAC._lastPos = PRAC.pos;
  const flagged = rec(no).flag;

  root.innerHTML = `
    <div class="exam-top">
      <div class="left">
        <button class="btn sm" data-act="pquit">${ico('left', 15)}<span>退出</span></button>
        <span class="tiny muted">${esc(PRAC.title || '专项刷')} · 第 ${PRAC.pos + 1}/${total} 题</span>
      </div>
      <div class="right"><span class="tiny muted">已看 ${seen}/${total}</span></div>
    </div>

    <div class="exam">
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
          </div>
        </div>
        <div class="qno">第 <span class="i">${PRAC.pos + 1}</span> / ${total} 题</div>
        <div class="qtext">${formatQText(q)}</div>
        <div id="qbody"></div>
        <div id="fb"></div>
        <div class="qactions">
          <button class="btn sm" data-act="pprev" ${PRAC.pos === 0 ? 'disabled' : ''}>${ico('left', 15)}<span>上一题</span></button>
          <div class="qnav">
            ${isObj(q) && !shown ? `<button class="btn primary sm" data-act="pcheck">${ico('check', 15)}<span>提交答案</span></button>` : ''}
            <button class="btn sm ${isObj(q) && !shown ? '' : 'primary'}" data-act="pnext"><span>${PRAC.pos === total - 1 ? '完成' : '下一题'}</span>${ico('right', 15)}</button>
          </div>
        </div>
        <div class="hintbar">
          <span><span class="kbd">1</span>–<span class="kbd">9</span> 选选项</span>
          <span><span class="kbd">Enter</span> ${isObj(q) && !shown ? '提交' : '下一题'}</span>
          <span><span class="kbd">←</span><span class="kbd">→</span> 切题</span>
          <span><span class="kbd">F</span> 收藏</span>
        </div>
      </div>
      <aside class="sheet-aside"><div class="sheetbox">
        <h3><span>本轮进度</span><span class="mono">${seen}/${total}</span></h3>
        <div class="grid" id="pgrid"></div>
        <div class="legend">
          <span><i style="background:var(--brand)"></i>当前</span>
          <span><i style="background:var(--ok-soft);border:1px solid var(--ok)"></i>答对</span>
          <span><i style="background:var(--bad-soft);border:1px solid var(--bad)"></i>答错</span>
          <span><i style="background:var(--brand-soft);border:1px solid var(--brand)"></i>已看</span>
        </div>
      </div></aside>
    </div>`;

  mountQuestionBody(root.querySelector('#qbody'), q, 'practice');
  const g = root.querySelector('#pgrid');
  if (g) {
    g.innerHTML = PRAC.list.map((n, i) => {
      const qq = BY_NO.get(n);
      let stCls = '';
      if (PRAC.shown[n] && qq) {
        if (isObj(qq)) {
          stCls = grade(qq, PRAC.ans[n]) ? 'ok' : 'bad';
        } else if (PRAC.eval && PRAC.eval[n] && PRAC.eval[n].length) {
          stCls = (selfScore(qq, PRAC.eval[n]) / (qq.marks || 1)) >= 0.6 ? 'ok' : 'bad';
        } else {
          stCls = 'done';
        }
      }
      return `<button type="button" data-act="pjump" data-i="${i}" class="${i === PRAC.pos ? 'cur' : ''} ${stCls}" aria-label="第 ${i + 1} 题">${i + 1}</button>`;
    }).join('');
  }
  if (isObj(q) && shown) {
    const ok = grade(q, PRAC.ans[no]);
    const fb = root.querySelector('#fb');
    fb.innerHTML = `<div class="refbox ${ok ? 'ok' : 'bad'}">
      <div class="lbl">${ico(ok ? 'check' : 'x', 14)}<span>${ok ? '答对了' : '答错了'} · 正确答案 ${esc(answerText(q))}</span></div>
      ${esc(q.expl || '')}</div>`;
  }
  setProgress((PRAC.pos + 1) / total);
}

function finishPractice(){
  const list = PRAC.list;
  let obj = 0, objOk = 0, subj = 0;
  list.forEach(n => {
    if (!PRAC.shown[n]) return;
    const q = BY_NO.get(n);
    if (isObj(q)) { obj++; if (grade(q, PRAC.ans[n])) objOk++; } else subj++;
  });
  UI.pracDone = { total: list.length, obj, objOk, subj, title: PRAC.title };
  PRAC = null; DB.prac = null; save();
  route();
}

function renderPracticeDone(root, d){
  const ratio = d.obj ? d.objOk / d.obj : 0;
  root.innerHTML = `<div class="card" style="text-align:center;padding:36px 20px">
    <div class="ring" style="margin:0 auto 16px">${ringSVG(ratio, 132, 10, ratio >= 0.6 ? 'var(--ok)' : 'var(--brand)')}<div class="val">${d.obj ? pct(ratio) : '—'}<small>${d.obj ? '%' : ''}</small></div></div>
    <h2 style="font-size:1.2rem">这一轮刷完了</h2>
    <p class="small muted" style="margin:8px 0 20px">${esc(d.title || '专项刷')} · 共 ${d.total} 题${d.obj ? `，客观题 ${d.obj} 道答对 ${d.objOk} 道` : ''}${d.subj ? `，主观题 ${d.subj} 道已自评` : ''}</p>
    <div class="row" style="justify-content:center">
      <button class="btn" data-act="go" data-to="#home">回首页</button>
      <button class="btn" data-act="go" data-to="#wrong">看错题本</button>
      <button class="btn primary" data-act="go" data-to="#practice">${ico('refresh', 15)}<span>再来一轮</span></button>
    </div>
  </div>`;
}
