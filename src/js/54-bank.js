/* ============================================================
   54 · 题库
   关键词检索 / 多维筛选 / 背题模式
   ============================================================ */
function matchQ(q, kw){
  if (!kw) return true;
  const k = kw.toLowerCase();
  const pool = [q.text, q.expl, q.ref]
    .concat((q.opts || []).map(o => o.t))
    .concat((q.points || []).map(p => p.t));
  return pool.some(s => s && s.toLowerCase().includes(k));
}

function bankRow(q, f){
  const r = DB.q[q.no] || {};
  const m = mastery(q.no);
  const state = DB.wrong[q.no] ? '<span class="badge bad">错题</span>'
    : m === 2 ? '<span class="badge ok">已掌握</span>'
    : m === 1 ? '<span class="badge warn">学习中</span>'
    : '<span class="badge gray">未做</span>';
  const kw = f.kw;
  const masked = !!(f.study && f.mask);
  const answerBlock = `${isObj(q)
    ? optsOf(q, false).map(o => {
        const right = q.type === 'tf' ? q.ans === o.k : q.ans.includes(o.k);
        return `<div class="optline ${right ? 'right' : ''}"><span class="k">${esc(o.k)}</span>
          <span>${highlight(o.t, kw)}</span>${right ? '<span class="mark-pick ok">正确</span>' : ''}</div>`;
      }).join('')
    : `<div class="refbox"><div class="lbl">参考答案</div>${highlight(q.ref, kw).replace(/\n/g, '<br>')}</div>`}
    ${q.expl ? `<div class="refbox" style="margin-top:10px"><div class="lbl">解析</div>${highlight(q.expl, kw)}</div>` : ''}`;

  const veiledOpts = isObj(q)
    ? optsOf(q, false).map(o => `<div class="optline"><span class="k">${esc(o.k)}</span><span>${highlight(o.t, kw)}</span></div>`).join('')
    : '';

  return `<details class="qrow" ${f.study ? 'open' : ''}>
    <summary><span class="chev">${ico('right', 14)}</span>
      <div class="grow">
        <div class="row tight">
          <span class="badge" style="background:color-mix(in srgb,${TYPE[q.type].c} 14%,transparent);color:${TYPE[q.type].c}">${TYPE[q.type].n}</span>
          <span class="badge gray">${q.marks}分</span>
          <span class="ttag" style="--c:${TOPIC_COLOR[q.topic]}">${TOPIC_NAME[q.topic]}</span>
          <span class="tiny muted">第 ${q.no} 题 · 第 ${q.set} 套</span>
          ${state}
        </div>
        <div class="t">${highlight(q.text, kw)}</div>
      </div>
      <button type="button" class="iconbtn sm ${r.flag ? 'on' : ''}" data-act="flag" data-no="${q.no}" title="收藏" aria-label="收藏">${ico('star', 15)}</button>
    </summary>
    <div class="body">
      ${masked
        ? `<div class="recall-veil">${veiledOpts}<button type="button" class="recall-mask" data-act="reveal">${ico('eye', 16)}<span>先在脑中作答，点击揭示参考答案与解析</span></button></div><div class="recall-body" hidden>${answerBlock}</div>`
        : answerBlock}
      <div class="notewrap">${r.note ? `<div class="note-box"><div class="lbl">我的笔记</div>${esc(r.note)}</div>` : ''}</div>
      <div class="row" style="margin-top:12px">
        <button type="button" class="btn sm" data-act="redo" data-scope="one" data-no="${q.no}">${ico('play', 14)}<span>练这题</span></button>
        <button type="button" class="btn sm" data-act="note" data-no="${q.no}">${ico('note', 14)}<span>${r.note ? '改笔记' : '记笔记'}</span></button>
      </div>
    </div>
  </details>`;
}

function screenBank(root){
  const f = UI.bank || (UI.bank = { kw: '', topic: 'all', type: 'all', status: 'all', study: false, mask: false });
  const seg = (key, items) => items.map(([v, l]) =>
    `<button data-bf="${key}" data-v="${v}" aria-pressed="${f[key] === v}">${l}</button>`).join('');
  const statusSeg = seg('status', [['all', '全部'], ['new', '没做过'], ['done', '做过'], ['wrong', '错题'], ['flag', '收藏']]);
  const topicSeg = seg('topic', [['all', '全部章节']].concat(TOPICS.map(t => [t.k, t.n])));
  const typeSeg = seg('type', [['all', '全部题型']].concat(TYPE_KEYS.map(k => [k, TYPE[k].n])));

  root.innerHTML = `
    <div class="bank-bar">
      <div class="searchbar">
        ${ico('search', 18)}
        <input class="input" id="bankKw" type="search" placeholder="搜索题干、选项、解析、参考答案…" value="${esc(f.kw)}" autocomplete="off" spellcheck="false">
        <button class="clear" id="bankClear" ${f.kw ? '' : 'hidden'} aria-label="清空">${ico('x', 15)}</button>
      </div>
      <div class="filters">
        <div class="seg">${statusSeg}</div>
        <div class="seg">${topicSeg}</div>
        <div class="seg">${typeSeg}</div>
      </div>
    </div>
    <div class="bank-meta">
      <span id="bankCount">—</span>
      <div class="toggles">
        <label class="switch study-toggle" id="bankMaskWrap" ${f.study ? '' : 'hidden'}><input type="checkbox" id="bankMask" ${f.mask ? 'checked' : ''}><span>先遮答案（主动回忆）</span></label>
        <label class="switch study-toggle"><input type="checkbox" id="bankStudy" ${f.study ? 'checked' : ''}><span>背题模式</span></label>
      </div>
    </div>
    <div class="bank-list" id="bankList"></div>`;

  const filtered = () => QS.filter(q => {
    if (f.topic !== 'all' && q.topic !== f.topic) return false;
    if (f.type !== 'all' && q.type !== f.type) return false;
    const r = DB.q[q.no];
    const done = !!(r && (r.seen || r.s > 0));
    if (f.status === 'new' && done) return false;
    if (f.status === 'done' && !done) return false;
    if (f.status === 'wrong' && !DB.wrong[q.no]) return false;
    if (f.status === 'flag' && !(r && r.flag)) return false;
    return matchQ(q, f.kw);
  });

  const paint = () => {
    const list = filtered();
    const c = root.querySelector('#bankCount');
    if (c) c.textContent = `共 ${list.length} 题` + (f.kw ? ` · 关键词「${f.kw}」` : '') + (f.study ? (f.mask ? ' · 主动回忆模式（点击揭示答案）' : ' · 背题模式已展开答案') : '');
    const box = root.querySelector('#bankList');
    if (!box) return;
    box.innerHTML = list.length
      ? list.map(q => bankRow(q, f)).join('')
      : `<div class="card"><div class="empty">${ico('search', 44)}<div>没有匹配的题目</div>
         <div class="tiny" style="margin-top:4px">换个关键词，或把筛选条件放宽</div></div></div>`;
  };
  paint();

  const kwInput = root.querySelector('#bankKw');
  const clearBtn = root.querySelector('#bankClear');
  let timer = null;
  if (kwInput) {
    kwInput.oninput = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        f.kw = kwInput.value.trim();
        if (clearBtn) clearBtn.hidden = !f.kw;
        paint();
      }, 180);
    };
  }
  if (clearBtn) {
    clearBtn.onclick = () => {
      f.kw = '';
      if (kwInput) { kwInput.value = ''; kwInput.focus(); }
      clearBtn.hidden = true;
      paint();
    };
  }
  root.querySelectorAll('[data-bf]').forEach(b => {
    b.onclick = () => {
      const k = b.dataset.bf, v = b.dataset.v;
      f[k] = v;
      root.querySelectorAll(`[data-bf="${k}"]`).forEach(x => x.setAttribute('aria-pressed', x === b));
      paint();
    };
  });
  const study = root.querySelector('#bankStudy');
  const mask = root.querySelector('#bankMask');
  const maskWrap = root.querySelector('#bankMaskWrap');
  if (study) study.onchange = () => {
    f.study = study.checked;
    if (maskWrap) maskWrap.hidden = !f.study;
    paint();
  };
  if (mask) mask.onchange = () => { f.mask = mask.checked; paint(); };
}
