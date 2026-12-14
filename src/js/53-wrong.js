/* ============================================================
   53 · 错题本
   ============================================================ */
const dueText = t => {
  const d = Math.ceil((t - Date.now()) / DAY);
  return d <= 0 ? '今天到期' : `${d} 天后复习`;
};

function screenWrong(root){
  const nos = wrongList();
  if (!nos.length) {
    root.innerHTML = emptyBox('check', '错题本是空的', `做错的题会自动收录，连对 ${OUT_STREAK} 次出列`,
      '<button class="btn sm" data-act="go" data-to="#practice">去专项刷</button>');
    return;
  }
  const byTopic = {};
  nos.forEach(n => { const k = BY_NO.get(n).topic; (byTopic[k] = byTopic[k] || []).push(n); });
  const due = dueList().length;
  const subjN = nos.filter(n => !isObj(BY_NO.get(n))).length;

  root.innerHTML = `
    <div class="card">
      <div class="wrong-head">
        <div>
          <h2>错题本 · ${nos.length} 题</h2>
          <p>${due ? `${due} 题今天到期，优先复习` : '按错误次数排序'} · 连对 ${OUT_STREAK} 次自动出列${subjN ? ` · 含主观题 ${subjN} 题` : ''}</p>
        </div>
        <div class="row tight">
          <button class="btn sm" data-act="print">${ico('printer', 15)}<span>打印</span></button>
          <button class="btn sm" data-act="redo" data-scope="due" ${due ? '' : 'disabled'}>${ico('clock', 15)}<span>复习到期</span></button>
          <button class="btn primary sm" data-act="redo" data-scope="all">${ico('refresh', 15)}<span>全部重刷</span></button>
        </div>
      </div>
      <div class="divider"></div>
      <div class="tiny muted" style="margin-bottom:8px">按章节（点一下只练这一组）</div>
      <div class="row">
        ${Object.keys(byTopic).map(k => `<button class="chip" data-act="redo" data-scope="topic" data-topic="${k}"><span class="ttag" style="--c:${TOPIC_COLOR[k]}">${TOPIC_NAME[k]}</span><span class="n">${byTopic[k].length}</span></button>`).join('')}
      </div>
    </div>
    <div class="sect"><h2>题目列表</h2><span class="tiny muted">点开看解析 · 可以记笔记</span></div>
    <div id="wlist"></div>`;

  const wl = root.querySelector('#wlist');
  nos.forEach(n => {
    const q = BY_NO.get(n), w = DB.wrong[n], r = DB.q[n] || {};
    const d = el('details', 'qrow');
    d.innerHTML = `<summary><span class="chev">${ico('right', 14)}</span>
      <div class="grow">
        <div class="row tight">
          <span class="badge bad">错 ${w.c} 次</span>
          ${w.streak ? `<span class="badge ok">连对 ${w.streak}/${OUT_STREAK}</span>` : ''}
          <span class="ttag" style="--c:${TOPIC_COLOR[q.topic]}">${TOPIC_NAME[q.topic]}</span>
          <span class="tiny muted">第 ${q.no} 题 · ${TYPE[q.type].n} ${q.marks}分 · ${w.due ? dueText(w.due) : ''}</span>
        </div>
        <div class="t">${esc(q.text)}</div>
      </div></summary>
      <div class="body">
        ${isObj(q)
          ? optsOf(q, false).map(o => {
              const right = q.type === 'tf' ? q.ans === o.k : q.ans.includes(o.k);
              return `<div class="optline ${right ? 'right' : ''}"><span class="k">${esc(o.k)}</span><span>${esc(o.t)}</span>${right ? '<span class="mark-pick ok">正确</span>' : ''}</div>`;
            }).join('')
          : `<div class="refbox"><div class="lbl">参考答案</div>${esc(q.ref).replace(/\n/g, '<br>')}</div>`}
        ${q.expl ? `<div class="refbox" style="margin-top:10px"><div class="lbl">解析</div>${esc(q.expl)}</div>` : ''}
        <div class="notewrap">${r.note ? `<div class="note-box"><div class="lbl">我的笔记</div>${esc(r.note)}</div>` : ''}</div>
        <div class="row" style="margin-top:12px">
          <button class="btn sm" data-act="redo" data-scope="one" data-no="${q.no}">${ico('play', 14)}<span>单独练这题</span></button>
          <button class="btn sm" data-act="note" data-no="${q.no}">${ico('note', 14)}<span>${r.note ? '改笔记' : '记笔记'}</span></button>
          <button class="btn sm danger" data-act="delwrong" data-no="${q.no}">已掌握，移出</button>
        </div>
      </div>`;
    wl.appendChild(d);
  });
}
