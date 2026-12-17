/* ============================================================
   90 · 事件委托 / 键盘 / 设置 / 启动
   ============================================================ */
function startNewSet(s){
  const go = () => { DB.session = null; startExam(s); navigate('#exam/' + s); };
  const sess = DB.session;
  if (sess && sess.set !== s) {
    confirmDialog({
      title: `放弃第 ${sess.set} 套？`,
      text: `第 ${sess.set} 套还有未完成的作答，开始第 ${s} 套会丢弃这些答案。`,
      ok: '放弃并开始', danger: true
    }).then(ok => { if (ok) go(); });
    return;
  }
  go();
}

const ACT = {
  go: b => navigate(b.dataset.to),

  /* ---------- 入口 ---------- */
  startset: b => startNewSet(Number(b.dataset.set)),
  newexam: () => navigate('#exam/new'),
  resume: () => navigate('#exam/' + (DB.session ? DB.session.set : 1)),
  review: () => {
    const nos = dueList();
    if (!nos.length) return toast('今天没有到期的题');
    startPractice(nos, '到期复习');
  },
  quick: b => {
    const mode = b.dataset.mode;
    const nos = QS.filter(q => (mode === 'obj' ? isObj(q) : !isObj(q))).map(q => q.no);
    for (let i = nos.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [nos[i], nos[j]] = [nos[j], nos[i]]; }
    startPractice(nos, mode === 'obj' ? '只刷选择题' : '只练主观题');
  },
  topicprac: b => {
    const k = b.dataset.topic;
    const nos = QS.filter(q => q.topic === k).map(q => q.no);
    if (!nos.length) return toast('这一章没有题');
    startPractice(nos, TOPIC_NAME[k] || '章节练习');
  },

  /* ---------- 模拟考 ---------- */
  jump: b => { closeDrawer(); EXAM.idx = +b.dataset.i; persistExam(); renderExam($('#app')); },
  qprev: () => { if (EXAM.idx > 0) { EXAM.idx--; persistExam(); renderExam($('#app')); } },
  qnext: () => {
    if (EXAM.idx < EXAM.list.length - 1) { EXAM.idx++; persistExam(); renderExam($('#app')); }
    else submitExam();
  },
  nextblank: () => {
    const n = EXAM.list.length;
    for (let k = 1; k <= n; k++) {
      const i = (EXAM.idx + k) % n;
      const a = EXAM.ans[EXAM.list[i].no];
      if (a == null || a === '') { EXAM.idx = i; persistExam(); renderExam($('#app')); return; }
    }
    toast('所有题都答了', 'ok');
  },
  submit: () => { closeDrawer(); submitExam(); },
  pause: () => toggleExamPause(),
  mark: () => {
    const q = EXAM.list[EXAM.idx];
    if (EXAM.mark[q.no]) delete EXAM.mark[q.no]; else EXAM.mark[q.no] = true;
    persistExam();
    renderExam($('#app'));
  },
  flag: b => {
    const on = toggleFlag(+b.dataset.no);
    b.classList.toggle('on', on);
    toast(on ? '已收藏' : '已取消收藏');
  },
  rtab: b => {
    UI.resultTab = b.dataset.tab;
    const v = $('#app').firstElementChild;
    if (v) screenResult(v);
  },
  again: () => {
    const s = RES ? RES.set : 1;
    RES = null;
    startExam(s);
    navigate('#exam/' + s);
  },
  home: () => { clearExamTimer(); EXAM = null; navigate('#home'); },

  /* ---------- 专项刷 ---------- */
  pcheck: () => {
    const no = PRAC.list[PRAC.pos], q = BY_NO.get(no);
    if (PRAC.ans[no] == null) return toast('先选个答案', 'bad');
    PRAC.shown[no] = true;
    const ok = grade(q, PRAC.ans[no]);
    recordAnswer(no, ok);
    persistPrac();
    renderPractice($('#app'));
    renderTabs('practice');
    toast(ok ? '答对了' : '已加入错题本', ok ? 'ok' : 'bad');
    if (ok && DB.cfg.autoNext) {
      setTimeout(() => {
        if (PRAC && PRAC.list[PRAC.pos] === no && PRAC.shown[no]) ACT.pnext();
      }, 600);
    }
  },
  pprev: () => { if (PRAC.pos > 0) { PRAC.pos--; persistPrac(); renderPractice($('#app')); } },
  pnext: () => {
    if (PRAC.pos < PRAC.list.length - 1) { PRAC.pos++; persistPrac(); renderPractice($('#app')); }
    else finishPractice();
  },
  pjump: b => { PRAC.pos = +b.dataset.i; persistPrac(); renderPractice($('#app')); },
  pquit: () => { PRAC = null; route(); },
  presume: () => { if (DB.prac) { PRAC = DB.prac; route(); } },
  pdiscard: () => { DB.prac = null; save(); route(); toast('已丢弃'); },

  /* ---------- 错题 / 题库 ---------- */
  redo: b => {
    const scope = b.dataset.scope;
    let nos;
    if (scope === 'one') nos = [+b.dataset.no];
    else if (scope === 'topic') nos = wrongList().filter(n => BY_NO.get(n).topic === b.dataset.topic);
    else if (scope === 'due') nos = dueList();
    else nos = wrongList();
    if (!nos || !nos.length) return toast('这里没有题');
    startPractice(nos, scope === 'one' ? '单题练习' : scope === 'due' ? '到期复习' : '错题重刷');
  },
  delwrong: b => {
    delete DB.wrong[+b.dataset.no];
    save(); route(); toast('已移出');
  },
  note: b => {
    const no = +b.dataset.no;
    const wrap = b.closest('details').querySelector('.notewrap');
    if (!wrap) return;
    const cur = (DB.q[no] && DB.q[no].note) || '';
    wrap.innerHTML = `<div style="margin-top:10px">
      <textarea class="ta" style="min-height:92px" placeholder="写下你的理解、易错点、关联法条…">${esc(cur)}</textarea>
      <div class="row tight" style="margin-top:8px">
        <button class="btn sm primary" data-act="notesave" data-no="${no}">保存</button>
        <button class="btn sm" data-act="notecancel" data-no="${no}">取消</button>
      </div></div>`;
    const ta = wrap.querySelector('textarea');
    if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
  },
  notesave: b => {
    const no = +b.dataset.no;
    const d = b.closest('details'), wrap = d.querySelector('.notewrap');
    const v = wrap.querySelector('textarea').value;
    setNote(no, v);
    wrap.innerHTML = v.trim() ? `<div class="note-box"><div class="lbl">我的笔记</div>${esc(v)}</div>` : '';
    const lab = d.querySelector('[data-act="note"] span');
    if (lab) lab.textContent = v.trim() ? '改笔记' : '记笔记';
    toast('笔记已保存', 'ok');
  },
  notecancel: b => {
    const d = b.closest('details'), wrap = d && d.querySelector('.notewrap');
    const no = +b.dataset.no;
    const cur = (DB.q[no] && DB.q[no].note) || '';
    if (wrap) wrap.innerHTML = cur.trim() ? `<div class="note-box"><div class="lbl">我的笔记</div>${esc(cur)}</div>` : '';
  },
  reveal: b => {
    const body = b.closest('.body');
    if (!body) return;
    const veil = body.querySelector('.recall-veil');
    const ans = body.querySelector('.recall-body');
    if (veil) veil.hidden = true;
    if (ans) ans.hidden = false;
  },
  print: () => {
    $$('#wlist details, .bank-list details').forEach(d => { d.open = true; });
    setTimeout(() => window.print(), 80);
  },

  /* ---------- 记录 ---------- */
  export: () => {
    const blob = new Blob([JSON.stringify(DB, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '刷题记录_' + todayKey() + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('已导出备份', 'ok');
  },
  import: () => { const f = $('#importFile'); if (f) f.click(); },
  reset: async () => {
    const ok = await confirmDialog({
      title: '清空所有记录？',
      text: '错题、笔记、收藏和成绩都会被清空，建议先导出备份。',
      ok: '清空', danger: true
    });
    if (!ok) return;
    clearExamTimer();
    DB = blank();
    DB.meta.firstAt = Date.now();
    PRAC = null; EXAM = null; RES = null;
    save();
    toast('已清空', 'ok');
    route();
  },
  keys: () => openKeys()
};

/* ---------- 全局点击委托 ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  e.preventDefault();
  if (b.closest('summary')) e.stopPropagation();
  const fn = ACT[b.dataset.act];
  if (fn) {
    try { fn(b); }
    catch (err) { console.error(err); toast('操作失败：' + err.message, 'bad'); }
  }
});

/* ---------- 键盘 ---------- */
function keyPick(q, idx, store, isExam){
  const opts = optsOf(q, !isExam && DB.cfg.shuffle).map(o => o.k);
  if (idx < 0 || idx >= opts.length) return false;
  const k = opts[idx];
  if (q.type === 'multi') {
    const cur = Array.isArray(store.ans[q.no]) ? store.ans[q.no].slice() : [];
    const i = cur.indexOf(k);
    if (i >= 0) cur.splice(i, 1); else cur.push(k);
    cur.sort();
    if (cur.length) store.ans[q.no] = cur; else delete store.ans[q.no];
  } else {
    if (store.ans[q.no] === k) delete store.ans[q.no]; else store.ans[q.no] = k;
  }
  return true;
}
function keyIdx(e){
  if (/^[1-9]$/.test(e.key)) return +e.key - 1;
  if (/^[a-hA-H]$/.test(e.key)) return e.key.toLowerCase().charCodeAt(0) - 97;
  return -1;
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (modalOpen()) { closeModal(false); return; }
    if (drawerOpen()) { closeDrawer(); return; }
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = document.activeElement && document.activeElement.tagName;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
  if (modalOpen() || drawerOpen()) return;

  if (e.key === '?') { e.preventDefault(); openKeys(); return; }
  if (e.key === '/') {
    e.preventDefault();
    navigate('#bank');
    setTimeout(() => { const i = $('#bankKw'); if (i) i.focus(); }, 60);
    return;
  }

  const app = $('#app');

  /* 模拟考 */
  if (location.hash.startsWith('#exam') && EXAM && !EXAM.submitted) {
    if (e.key === 'p' || e.key === 'P') {
      if ((DB.cfg.minutes || 0) > 0) { e.preventDefault(); toggleExamPause(); return; }
    }
    if (EXAM.paused) return;
    const q = EXAM.list[EXAM.idx];
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (EXAM.idx < EXAM.list.length - 1) { EXAM.idx++; persistExam(); renderExam(app); }
      return;
    }
    if (e.key === 'ArrowLeft') { e.preventDefault(); ACT.qprev(); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (EXAM.idx < EXAM.list.length - 1) { EXAM.idx++; persistExam(); renderExam(app); }
      return;
    }
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      const on = toggleFlag(q.no);
      const btn = app.querySelector('[data-act="flag"]');
      if (btn) btn.classList.toggle('on', on);
      toast(on ? '已收藏' : '已取消收藏');
      return;
    }
    if (e.key === 'm' || e.key === 'M') { e.preventDefault(); ACT.mark(); return; }
    const idx = keyIdx(e);
    if (idx >= 0 && isObj(q)) {
      e.preventDefault();
      if (keyPick(q, idx, EXAM, true)) {
        persistExam();
        const box = app.querySelector('#qbody');
        if (box) mountQuestionBody(box, q, 'exam');
        refreshExamMeta();
      }
    }
    return;
  }

  /* 专项刷 */
  if (location.hash.startsWith('#practice') && PRAC) {
    const no = PRAC.list[PRAC.pos], q = BY_NO.get(no);
    if (e.key === 'ArrowRight') { e.preventDefault(); ACT.pnext(); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); ACT.pprev(); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (isObj(q) && !PRAC.shown[no]) ACT.pcheck(); else ACT.pnext();
      return;
    }
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      const on = toggleFlag(no);
      const btn = app.querySelector('[data-act="flag"]');
      if (btn) btn.classList.toggle('on', on);
      toast(on ? '已收藏' : '已取消收藏');
      return;
    }
    const idx = keyIdx(e);
    if (idx >= 0 && isObj(q) && !PRAC.shown[no]) {
      e.preventDefault();
      if (keyPick(q, idx, PRAC, false)) {
        persistPrac();
        const box = app.querySelector('#qbody');
        if (box) mountQuestionBody(box, q, 'practice');
      }
    }
  }
});

/* ---------- 快捷键帮助 ---------- */
function openKeys(){
  modalPrevFocus = document.activeElement;
  const m = $('#modal');
  m.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-labelledby="keysTitle" style="width:min(540px,100%)">
    <h3 id="keysTitle">键盘快捷键</h3>
    <div class="keys" style="margin-top:14px">
      <div class="k"><span class="kbd">1</span>–<span class="kbd">9</span> / <span class="kbd">A</span>–<span class="kbd">H</span></div><div>选择对应选项（判断题按 1 / 2）</div>
      <div class="k"><span class="kbd">←</span><span class="kbd">→</span></div><div>上一题 / 下一题</div>
      <div class="k"><span class="kbd">Enter</span></div><div>练习：提交答案或下一题；考试：下一题</div>
      <div class="k"><span class="kbd">F</span></div><div>收藏当前题</div>
      <div class="k"><span class="kbd">M</span></div><div>考试中标记「不确定」</div>
      <div class="k"><span class="kbd">P</span></div><div>限时模拟考暂停 / 继续计时</div>
      <div class="k"><span class="kbd">/</span></div><div>直达题库搜索</div>
      <div class="k"><span class="kbd">Esc</span></div><div>关闭弹窗 / 抽屉</div>
      <div class="k"><span class="kbd">?</span></div><div>打开这个帮助</div>
    </div>
    <div class="acts"><button type="button" class="btn sm primary" data-m="1">知道了</button></div>
  </div>`;
  m.removeAttribute('inert');
  m.setAttribute('aria-hidden', 'false');
  m.classList.add('on');
  modalResolve = () => {};
  const okBtn = m.querySelector('[data-m]');
  if (okBtn) {
    okBtn.onclick = () => closeModal(true);
    setTimeout(() => okBtn.focus(), 30);
  }
  m.onclick = e => { if (e.target === m) closeModal(false); };
}

/* ---------- 顶栏按钮 ---------- */
$('#themeBtn').onclick = () => {
  const order = ['auto', 'light', 'dark'];
  DB.cfg.theme = order[(order.indexOf(DB.cfg.theme) + 1) % 3];
  save(); applyTheme();
  toast(DB.cfg.theme === 'auto' ? '跟随系统' : DB.cfg.theme === 'light' ? '浅色' : '深色');
};
$('#searchBtn').onclick = () => {
  navigate('#bank');
  setTimeout(() => { const i = $('#bankKw'); if (i) i.focus(); }, 60);
};
$('#moreBtn').onclick = () => {
  const c = DB.cfg;
  const seg = (id, key, items) => `<div class="seg" id="${id}">${items.map(([v, l]) =>
    `<button data-v="${v}" aria-pressed="${c[key] === v}">${l}</button>`).join('')}</div>`;
  openDrawer(`<div class="dhead"><b>设置</b><button type="button" class="iconbtn sm" data-close aria-label="关闭">${ico('x', 16)}</button></div>
    <div class="stack" style="gap:16px">
      <div class="between"><span class="small">界面皮肤</span>${seg('setSkin', 'skin', [['codex', '法典宣纸'], ['indigo', '靛蓝极光']])}</div>
      <div class="between"><span class="small">明暗主题</span>${seg('setTheme', 'theme', [['auto', '跟随'], ['light', '浅色'], ['dark', '深色']])}</div>
      <div class="between"><span class="small">字号</span>${seg('setFs', 'fs', [['s', '小'], ['m', '标准'], ['l', '大'], ['xl', '特大']])}</div>
      <div class="between"><span class="small">模拟考限时</span>
        <div class="row tight" style="flex-wrap:nowrap"><input id="minsD" class="input" type="number" min="0" max="180" value="${c.minutes || 0}" style="width:88px;text-align:center"><span class="small muted nowrap">分钟</span></div></div>
      <div class="between"><span class="small">每日目标</span>
        <div class="row tight" style="flex-wrap:nowrap"><input id="goalD" class="input" type="number" min="5" max="200" step="5" value="${c.goal || 30}" style="width:88px;text-align:center"><span class="small muted nowrap">题</span></div></div>
      <div class="tiny muted">皮肤与字号立即生效；限时填 0 为不限时，修改后新开套卷生效。</div>
      <div class="divider" style="margin:0"></div>
      <div class="row tight">
        <button type="button" class="btn sm" data-act="export">${ico('download', 15)}<span>导出备份</span></button>
        <button type="button" class="btn sm" data-act="import">${ico('upload', 15)}<span>导入备份</span></button>
        <button type="button" class="btn sm" data-act="keys">${ico('keyboard', 15)}<span>快捷键</span></button>
      </div>
      <div class="tiny muted">题库：砺儒云「大数据伦理与法律期末练习汇总」${TOTAL_Q} 题 / ${TOTAL_MARKS} 分 / ${SET_COUNT} 套。学习数据仅存本机浏览器。</div>
    </div>`, d => {
    d.querySelector('[data-close]').onclick = closeDrawer;
    const bind = (id, key, after) => {
      d.querySelectorAll(`#${id} button`).forEach(b => {
        b.onclick = () => {
          DB.cfg[key] = b.dataset.v;
          save();
          d.querySelectorAll(`#${id} button`).forEach(x => x.setAttribute('aria-pressed', x === b));
          if (after) after(b.dataset.v);
        };
      });
    };
    bind('setSkin', 'skin', v => { applyTheme(); toast(v === 'codex' ? '已切换：法典宣纸' : '已切换：靛蓝极光'); });
    bind('setTheme', 'theme', applyTheme);
    bind('setFs', 'fs', applyTheme);
    const mins = d.querySelector('#minsD'), goal = d.querySelector('#goalD');
    if (mins) mins.onchange = e => { DB.cfg.minutes = Math.max(0, Math.min(180, parseInt(e.target.value, 10) || 0)); save(); toast('已保存'); };
    if (goal) goal.onchange = e => { DB.cfg.goal = Math.max(5, Math.min(200, parseInt(e.target.value, 10) || 30)); save(); toast('已保存'); };
  });
};
$('#sheetFab').onclick = () => {
  const ansd = examAnswered(), total = EXAM ? EXAM.list.length : 0;
  openDrawer(`<div class="dhead"><b>答题卡 <span class="mono tiny muted" style="font-weight:600;margin-left:6px">${ansd}/${total}</span></b><button type="button" class="iconbtn sm" data-close aria-label="关闭">${ico('x', 16)}</button></div>
    <div class="sheetbox js-sheetbox" data-no-head="1" style="border:0;box-shadow:none;padding:0"></div>`, d => {
    d.querySelector('[data-close]').onclick = closeDrawer;
    paintSheets(d);
  });
};

/* ---------- 导入备份（全局隐藏 input） ---------- */
const importInput = $('#importFile');
if (importInput) {
  importInput.onchange = () => {
    const f = importInput.files[0];
    if (!f) return;
    const fr = new FileReader();
    fr.onload = async () => {
      try {
        const o = JSON.parse(fr.result);
        if (!o || typeof o !== 'object' || !o.q) throw new Error('不是有效的备份文件');
        const ok = await confirmDialog({
          title: '导入备份？',
          text: '导入会覆盖当前的错题、笔记、收藏和成绩。',
          ok: '覆盖导入', danger: true
        });
        if (!ok) return;
        DB = normalize(o);
        save();
        toast('已导入', 'ok');
        route();
      } catch (e) { toast('导入失败：' + e.message, 'bad'); }
    };
    fr.readAsText(f);
    importInput.value = '';
  };
}

/* ---------- 启动 ---------- */
try {
  $('#searchBtn').innerHTML = ico('search', 18);
  $('#moreBtn').innerHTML = ico('sliders', 18);

  if (!BANK) {
    $('#app').innerHTML = `<div class="card"><h2>题库加载失败</h2>
      <p class="small muted" style="margin-top:8px;line-height:1.9">内置题库数据没读出来。如果是在微信的文件预览里打开，多半是预览器把页面代码清洗过了；换成系统浏览器打开即可。</p></div>`;
  } else {
    applyTheme();
    route();
    window.addEventListener('hashchange', route);
    window.addEventListener('beforeunload', () => {
      if (EXAM && !EXAM.submitted) persistExam();
      if (PRAC) { DB.prac = PRAC; save(); }
    });
  }
  window.__booted = true;
} catch (err) {
  console.error(err);
  if (window.__bootFail) window.__bootFail('页面启动失败', '错误信息：' + (err && err.message ? err.message : err));
}
