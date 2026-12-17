/* ============================================================
   55 · 统计
   ============================================================ */
function buildAdvice(){
  const out = [];
  const due = dueList().length;
  if (due) out.push({ ic: 'clock', t: `今天有 ${due} 题到期`, p: '先清掉到期的错题，记忆曲线最划算', act: 'review', attrs: '', label: '去复习' });

  const weak = topicStats().filter(t => t.n >= 5 && t.acc < 0.6).sort((a, b) => a.acc - b.acc)[0];
  if (weak) out.push({ ic: 'target', t: `${weak.name} 正确率只有 ${pct(weak.acc)}%`, p: '这是当前最薄弱的章节，建议专项刷一轮', act: 'topicprac', attrs: `data-topic="${weak.k}"`, label: '练这章' });

  const untouched = TOPICS.filter(t => !QS.some(q => q.topic === t.k && DB.q[q.no] && (DB.q[q.no].seen || DB.q[q.no].s > 0)));
  if (untouched.length) out.push({ ic: 'book', t: `有 ${untouched.length} 个章节还没碰过`, p: untouched.map(t => t.n).join('、'), act: 'go', attrs: 'data-to="#bank"', label: '看题库' });

  const noExam = SET_COUNT - Object.keys(DB.exam).length;
  if (noExam) out.push({ ic: 'paper', t: `还有 ${noExam} 套卷没做过`, p: '限时模拟能练出时间感和答题节奏', act: 'newexam', attrs: '', label: '选一套' });

  const subjDone = QS.filter(q => !isObj(q) && DB.q[q.no] && DB.q[q.no].self != null).length;
  if (subjDone < subjCount() * 0.3) {
    out.push({ ic: 'note', t: `主观题只自评了 ${subjDone}/${subjCount()} 题`, p: '主观题占分多，考前至少把给分点过一遍', act: 'quick', attrs: 'data-mode="subj"', label: '练主观' });
  }
  return out.slice(0, 4);
}

function screenStats(root){
  const done = doneCount(), acc = accuracy(), wrong = wrongCount(), due = dueList().length;
  const totalAtt = totalAttempts();
  const st = streak(), tdone = todayDone(), goal = DB.cfg.goal || 30;
  const mc = masteryCount();
  const ts = topicStats(), tys = typeStats();

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const t = Date.now() - (6 - i) * DAY;
    const k = todayKey(t);
    return { k, v: DB.days[k] || { n: 0, o: 0, r: 0 }, today: i === 6 };
  });
  const maxN = Math.max(1, ...last7.map(d => d.v.n));

  root.innerHTML = `
    <div class="statgrid">
      <div class="stat"><div class="k">${ico('layers', 14)}<span>已练题目</span></div><div class="v">${done}<small> / ${TOTAL_Q}</small></div><div class="d">未学 ${mc[0]} · 学习中 ${mc[1]}</div></div>
      <div class="stat"><div class="k">${ico('target', 14)}<span>客观题正确率</span></div><div class="v">${pct(acc)}<small> %</small></div><div class="d">共作答 ${totalAtt} 次</div></div>
      <div class="stat"><div class="k">${ico('flame', 14)}<span>连续学习</span></div><div class="v">${st}<small> 天</small></div><div class="d">今日 ${tdone}/${goal} 题</div></div>
      <div class="stat"><div class="k">${ico('clock', 14)}<span>待复习 / 错题</span></div><div class="v">${due}<small> / ${wrong}</small></div><div class="d">${due ? '今天该复习了' : '暂时没有到期的'}</div></div>
    </div>

    <div class="card" style="margin-top:14px">
      <div class="between"><h2 style="font-size:.9rem">备考建议</h2><span class="tiny muted">按当前数据自动生成</span></div>
      <div class="advice" style="margin-top:12px">
        ${buildAdvice().map(a => `<div class="item">
          <span class="ic">${ico(a.ic, 16)}</span>
          <div class="grow"><b>${esc(a.t)}</b><p>${esc(a.p)}</p></div>
          <button class="go" data-act="${a.act}" ${a.attrs || ''}>${a.label}</button>
        </div>`).join('') || '<div class="tiny muted">目前没有明显短板，保持节奏即可。</div>'}
      </div>
    </div>

    <div class="card">
      <div class="between"><h2 style="font-size:.9rem">最近 7 天</h2><span class="tiny muted">柱高＝当天完成题数，深色＝其中答对比例</span></div>
      <div class="spark">
        ${last7.map(d => {
          const h = Math.round(d.v.n / maxN * 100);
          return `<div class="col ${d.today ? 'today' : ''}" title="${d.k}：完成 ${d.v.n} 题">
            <i style="height:${Math.max(4, h)}%"><b style="height:${d.v.o ? Math.round(d.v.r / d.v.o * 100) : 0}%"></b></i>
            <span>${d.k.slice(5).replace('-', '/')}</span></div>`;
        }).join('')}
      </div>
      <div class="divider"></div>
      <div class="between"><h2 style="font-size:.9rem">近 4 周</h2><span class="tiny muted">颜色越深学得越多</span></div>
      <div class="heat">
        ${Array.from({ length: 28 }, (_, i) => {
          const t = Date.now() - (27 - i) * DAY;
          const k = todayKey(t), v = DB.days[k];
          const n = v ? v.n : 0;
          const lv = !n ? 0 : n < 10 ? 1 : n < 25 ? 2 : n < 50 ? 3 : 4;
          return `<i data-l="${lv}" title="${k}：${n} 题"></i>`;
        }).join('')}
      </div>
      <div class="heat-legend"><span>少</span><i></i><i data-l="1"></i><i data-l="2"></i><i data-l="3"></i><i data-l="4"></i><span>多</span></div>
    </div>

    <div class="card">
      <h2 style="font-size:.9rem;margin-bottom:14px">题型正确率</h2>
      ${tys.map(t => {
        const isO = t.k === 'single' || t.k === 'multi' || t.k === 'tf';
        const val = isO ? (t.n ? pct(t.acc) : null) : (t.self != null ? pct(t.self) : null);
        const color = val == null ? 'transparent' : val >= 80 ? 'var(--ok)' : val >= 60 ? 'var(--brand)' : 'var(--bad)';
        return `<div class="typerow">
          <span>${t.name}</span>
          <div class="bar"><i style="width:${val || 0}%;background:${color}"></i></div>
          <span class="mono">${val == null ? '—' : val + '%'} · ${t.seen}/${t.count}</span>
        </div>`;
      }).join('')}
      <div class="tiny muted" style="margin-top:10px">主观题按自评得分率统计，未自评的显示「—」。</div>
    </div>

    <div class="card">
      <h2 style="font-size:.9rem;margin-bottom:14px">章节掌握度</h2>
      <div class="topiclist">
        ${ts.map(t => {
          const c = TOPIC_COLOR[t.k];
          return `<div class="topicrow" style="--c:${c}">
            <div>
              <div class="nm"><span class="ttag" style="--c:${c}">${esc(t.name)}</span>
                <span class="cnt">${t.seen}/${t.count} 题 · 正确率 ${t.n ? pct(t.acc) + '%' : '—'}${t.wrong ? ` · 错题 ${t.wrong}` : ''}</span></div>
              <div class="bar"><i style="width:${t.n ? pct(t.acc) : 0}%"></i></div>
            </div>
            <button class="go" data-act="topicprac" data-topic="${t.k}">练这章</button>
          </div>`;
        }).join('')}
      </div>
    </div>

    <div class="card">
      <div class="between"><h2 style="font-size:.9rem">记录管理</h2><span class="tiny muted">换电脑或换浏览器时用</span></div>
      <div class="row" style="margin-top:12px">
        <button class="btn sm" data-act="export">${ico('download', 15)}<span>导出备份</span></button>
        <button class="btn sm" data-act="import">${ico('upload', 15)}<span>导入备份</span></button>
        <button class="btn sm danger" data-act="reset">${ico('trash', 15)}<span>清空记录</span></button>
      </div>
      <div class="tiny muted" style="margin-top:10px">备份是一个 JSON 文件，包含错题、笔记、收藏和成绩，不含题库本身。</div>
    </div>`;
}
