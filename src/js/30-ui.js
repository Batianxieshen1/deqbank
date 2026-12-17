/* ============================================================
   30 · UI 工具
   DOM 助手 / Toast / 模态 / 抽屉 / 题目区渲染
   ============================================================ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const el = (t, c, x) => {
  const n = document.createElement(t);
  if (c) n.className = c;
  if (x != null) n.textContent = x;
  return n;
};
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* 分数显示：整数不带小数点，其余保留 1 位 */
const fmtScore = v => String(Math.round((v || 0) * 10) / 10);

/* ---------- Toast ---------- */
let toastTimer = null;
function toast(msg, kind){
  const t = $('#toast');
  if (!t) return;
  const color = kind === 'ok' ? '#5ee0ad' : kind === 'bad' ? '#ff9d92' : '';
  t.innerHTML = (color ? `<span style="color:${color}">${ico(kind === 'ok' ? 'check' : 'x', 16)}</span>` : '')
    + `<span>${esc(msg)}</span>`;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 2100);
}

/* ---------- 抽屉 ---------- */
let drawerPrevFocus = null;
function openDrawer(html, onMount){
  drawerPrevFocus = document.activeElement;
  const d = $('#drawer'), s = $('#scrim');
  d.innerHTML = `<div class="grab"></div>` + html;
  d.removeAttribute('inert');
  d.setAttribute('aria-hidden', 'false');
  d.classList.add('on'); s.classList.add('on');
  s.onclick = closeDrawer;
  if (onMount) onMount(d);
}
function closeDrawer(){
  const d = $('#drawer');
  if (d) {
    d.classList.remove('on');
    d.setAttribute('aria-hidden', 'true');
    d.setAttribute('inert', '');
  }
  $('#scrim').classList.remove('on');
  const prev = drawerPrevFocus;
  drawerPrevFocus = null;
  if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
    try { prev.focus(); } catch (e) {}
  }
}
const drawerOpen = () => $('#drawer').classList.contains('on');

/* ---------- 模态确认（带焦点接入与关闭还原） ---------- */
let modalResolve = null;
let modalPrevFocus = null;
function closeModal(val){
  const m = $('#modal');
  if (m) {
    m.classList.remove('on');
    m.setAttribute('aria-hidden', 'true');
    m.setAttribute('inert', '');
  }
  const cb = modalResolve;
  modalResolve = null;
  const prev = modalPrevFocus;
  modalPrevFocus = null;
  if (cb) cb(val);
  if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
    try { prev.focus(); } catch (e) {}
  }
}
function confirmDialog(opt){
  return new Promise(resolve => {
    modalPrevFocus = document.activeElement;
    const m = $('#modal');
    m.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
      <h3 id="modalTitle">${esc(opt.title || '确认')}</h3>
      <p>${esc(opt.text || '')}</p>
      <div class="acts">
        ${opt.cancel === null ? '' : `<button type="button" class="btn sm" data-m="0">${esc(opt.cancel || '取消')}</button>`}
        <button type="button" class="btn sm ${opt.danger ? 'danger' : 'primary'}" data-m="1">${esc(opt.ok || '确定')}</button>
      </div></div>`;
    m.removeAttribute('inert');
    m.setAttribute('aria-hidden', 'false');
    m.classList.add('on');
    modalResolve = resolve;
    m.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => closeModal(b.dataset.m === '1'); });
    m.onclick = e => { if (e.target === m) closeModal(false); };
    const focusTarget = m.querySelector(opt.danger ? '[data-m="0"]' : '[data-m="1"]') || m.querySelector('[data-m]');
    if (focusTarget) setTimeout(() => focusTarget.focus(), 30);
  });
}
const modalOpen = () => $('#modal').classList.contains('on');

/* ---------- 圆环 ---------- */
/* 渐变描边需要一份全局 <defs>；放在 0×0 的 svg 里（不能用 display:none，否则引用会失效） */
function ensureRingDefs(){
  if (document.getElementById('ringDefs')) return;
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('id', 'ringDefs');
  s.setAttribute('width', '0'); s.setAttribute('height', '0');
  s.setAttribute('aria-hidden', 'true');
  s.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  s.innerHTML = `<defs>
    <linearGradient id="rgBrand" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" style="stop-color:var(--accent)"/>
      <stop offset=".5" style="stop-color:var(--brand-2)"/>
      <stop offset="1" style="stop-color:var(--brand)"/>
    </linearGradient>
    <linearGradient id="rgOk" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" style="stop-color:#5ee0ad"/>
      <stop offset="1" style="stop-color:var(--ok)"/>
    </linearGradient>
  </defs>`;
  document.body.appendChild(s);
}
function ringSVG(ratio, size, stroke, color){
  ensureRingDefs();
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const off = c * (1 - Math.max(0, Math.min(1, ratio || 0)));
  const paint = /ok/i.test(String(color || '')) ? 'url(#rgOk)' : 'url(#rgBrand)';
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${stroke}"/>
    <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${paint}" stroke-width="${stroke}"
      stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}"/>
  </svg>`;
}

/* ---------- 空状态 ---------- */
function emptyBox(icon, title, sub, action){
  return `<div class="card"><div class="empty">${ico(icon, 44)}
    <div>${esc(title)}</div>
    ${sub ? `<div class="tiny" style="margin-top:4px">${esc(sub)}</div>` : ''}
    ${action ? `<div style="margin-top:14px">${action}</div>` : ''}</div></div>`;
}

/* ---------- 给分点自评 ---------- */
function buildPoints(q, picked, onChange){
  const pts = el('div', 'points');
  const groups = [...new Set(q.points.map(p => p.g))];
  groups.forEach(g => {
    if (q.stems && q.stems[g - 1]) pts.appendChild(el('div', 'ghead', `(${g}) ${q.stems[g - 1]}`));
    q.points.forEach((p, i) => {
      if (p.g !== g) return;
      const on = picked.includes(i);
      const lab = el('label', 'pt' + (on ? ' on' : ''));
      lab.innerHTML = `<input type="checkbox" ${on ? 'checked' : ''}><div class="ptxt">${esc(p.t)}</div><div class="pw">${p.w.toFixed(1)}分</div>`;
      lab.querySelector('input').onchange = e => {
        const v = e.target.checked;
        const k = picked.indexOf(i);
        if (v && k < 0) picked.push(i);
        if (!v && k >= 0) picked.splice(k, 1);
        lab.classList.toggle('on', v);
        onChange(picked);
      };
      pts.appendChild(lab);
    });
  });
  return pts;
}

/* ---------- 题目作答区（模拟考 / 专项刷共用） ---------- */
function mountQuestionBody(box, q, mode){
  box.innerHTML = '';
  const isExam = mode === 'exam';
  const st = isExam ? EXAM : PRAC;
  const cur = st.ans[q.no];
  const revealed = !isExam && !!PRAC.shown[q.no];
  const shuffle = !isExam && !!DB.cfg.shuffle;

  const setVal = val => {
    if (val == null) delete st.ans[q.no]; else st.ans[q.no] = val;
    if (isExam) persistExam(); else persistPrac();
    mountQuestionBody(box, q, mode);
    if (isExam) refreshExamMeta();
  };

  /* 客观题 */
  if (isObj(q)) {
    const wrap = el('div', q.type === 'tf' ? 'tf-row' : 'opts');
    optsOf(q, shuffle).forEach(o => {
      const sel = Array.isArray(cur) ? cur.includes(o.k) : cur === o.k;
      const b = el('button', 'opt' + (sel ? ' sel' : ''));
      b.type = 'button';
      b.innerHTML = `<div class="mark">${esc(o.k)}</div><div class="txt">${esc(o.t)}</div>`;
      if (revealed) {
        b.classList.add('lock');
        const right = q.type === 'tf' ? q.ans === o.k : q.ans.includes(o.k);
        if (right) b.classList.add('ok');
        else if (sel) b.classList.add('bad');
        if (right && sel) b.insertAdjacentHTML('beforeend', '<span class="flag good">选对了</span>');
        else if (right) b.insertAdjacentHTML('beforeend', '<span class="flag miss">正确项</span>');
        else if (sel) b.insertAdjacentHTML('beforeend', '<span class="flag err">你选的</span>');
      } else {
        b.onclick = () => {
          if (q.type === 'multi') {
            const arr = Array.isArray(cur) ? cur.slice() : [];
            const i = arr.indexOf(o.k);
            if (i >= 0) arr.splice(i, 1); else arr.push(o.k);
            arr.sort();
            setVal(arr.length ? arr : null);
          } else setVal(cur === o.k ? null : o.k);
        };
      }
      wrap.appendChild(b);
    });
    box.appendChild(wrap);
    if (q.type === 'multi' && !revealed) {
      const h = el('div', 'tiny muted', '多选题 · 可选多项，再点一次取消');
      h.style.marginTop = '10px';
      box.appendChild(h);
    }
    return;
  }

  /* 主观题 · 模拟考 */
  if (isExam) {
    const ta = el('textarea', 'ta');
    ta.placeholder = q.type === 'term'
      ? '先用一句话下定义，再补核心要素或适用边界。交卷后对照参考答案自评。'
      : '写下答题要点，分问作答更容易拿分。交卷后对照参考答案自评。';
    ta.value = typeof cur === 'string' ? cur : '';
    ta.oninput = () => { st.ans[q.no] = ta.value; persistExam(); };
    box.appendChild(ta);
    const h = el('div', 'tiny muted', '写多写少都计入已答；交卷后按给分点自评。');
    h.style.marginTop = '8px';
    box.appendChild(h);
    return;
  }

  /* 主观题 · 练习：先写，再揭晓 */
  if (!revealed) {
    const ta = el('textarea', 'ta');
    ta.placeholder = '先自己作答（不记分，只用于对照）';
    ta.value = PRAC.text[q.no] || '';
    ta.oninput = () => { PRAC.text[q.no] = ta.value; persistPrac(); };
    box.appendChild(ta);
    const row = el('div', 'row');
    row.style.marginTop = '12px';
    const b = el('button', 'btn primary');
    b.innerHTML = ico('eye', 16) + '<span>看参考答案</span>';
    b.onclick = () => {
      PRAC.shown[q.no] = true;
      const r = rec(q.no);
      r.seen = true; r.lastAt = Date.now();
      save(); persistPrac();
      renderPractice($('#app'));
    };
    row.appendChild(b);
    box.appendChild(row);
    return;
  }

  const mine = PRAC.text[q.no];
  if (mine && mine.trim()) {
    const m = el('div', 'card flat tight');
    m.style.margin = '0 0 12px';
    m.innerHTML = `<div class="tiny muted" style="margin-bottom:4px">我写的</div><div class="small" style="white-space:pre-wrap">${esc(mine)}</div>`;
    box.appendChild(m);
  }
  const ref = el('div', 'refbox');
  ref.innerHTML = `<div class="lbl">${ico('book', 14)}<span>参考答案</span></div>${esc(q.ref).replace(/\n/g, '<br>')}`;
  box.appendChild(ref);

  const picked = PRAC.eval[q.no] || (PRAC.eval[q.no] = []);
  const scoreEl = el('div', 'selfscore');
  const paint = () => {
    const got = selfScore(q, picked);
    scoreEl.innerHTML = `<span>自评 <b>${got.toFixed(1)}</b> / ${q.marks} 分</span>
      <span class="tiny muted">${got / q.marks >= 0.6 ? '达到六成，已算掌握' : '不足六成，会进错题本'}</span>`;
  };
  box.appendChild(buildPoints(q, picked, () => { applySelfEval(q, picked, PRAC); paint(); }));
  paint();
  box.appendChild(scoreEl);
}
