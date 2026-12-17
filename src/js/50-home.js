/* ============================================================
   50 · 首页
   ============================================================ */
function screenHome(root){
  const done = doneCount(), acc = accuracy();
  const due = dueList().length, wrong = wrongCount();
  const sess = DB.session;
  const bests = Object.values(DB.exam).map(x => x.best);
  const avg = bests.length ? bests.reduce((a, b) => a + b, 0) / bests.length : 0;
  const st = streak(), tdone = todayDone(), goal = DB.cfg.goal || 30;
  const mc = masteryCount();
  const h = new Date().getHours();
  const greet = h < 6 ? '夜深了' : h < 11 ? '早上好' : h < 14 ? '中午好' : h < 19 ? '下午好' : '晚上好';

  root.innerHTML = `
    <div class="hello">
      <div>
        <h2>${greet}，今天也刷一点</h2>
        <p>${TOTAL_Q} 题 / ${TOTAL_MARKS} 分 / ${SET_COUNT} 套等值卷 · 已掌握 ${mc[2]} 题</p>
      </div>
      <div class="streak ${st ? '' : 'cold'}">${ico('flame', 15)}<span>${st ? `连续学习 ${st} 天` : '今天还没开始'}</span></div>
    </div>

    <div class="hero">
      <section class="card hero-main">
        <div class="eyebrow">${sess ? '未完成的模拟考' : '模拟考'}</div>
        <h2>${sess ? `第 ${sess.set} 套 · ${(DB.cfg.minutes || 0) > 0 ? '还剩 ' + fmtClock(sess.left) : '不限时进行中'}` : '开一套模拟卷'}</h2>
        <div class="sub">${sess
          ? `已答 ${Object.keys(sess.ans || {}).length}/${SET_SIZE} 题，随时可以接着做。`
          : `每套 ${SET_SIZE} 题、100 分。客观题自动判分，主观题按给分点自评。`}</div>
        <div class="kpis">
          <div class="kpi"><b>${done}<small>/${TOTAL_Q}</small></b><span>已练题目</span></div>
          <div class="kpi"><b>${pct(acc)}<small>%</small></b><span>客观题正确率</span></div>
          <div class="kpi"><b>${bests.length}<small>/${SET_COUNT}</small></b><span>完成套卷</span></div>
        </div>
        <div class="hero-actions">
          <button class="btn primary lg" data-act="${sess ? 'resume' : 'newexam'}">${ico('play', 16)}<span>${sess ? '继续答题' : '选一套开始'}</span></button>
          ${sess
            ? '<button class="btn lg" data-act="newexam">换一套</button>'
            : `<button class="btn lg" data-act="go" data-to="#practice">${ico('target', 16)}<span>专项刷题</span></button>`}
        </div>
      </section>

      <aside class="hero-side">
        <div class="card mini-card">
          <div class="top-line"><h3>今日待复习</h3><span class="badge ${due ? 'warn' : 'gray'}">${due ? '到期 ' + due : '暂无'}</span></div>
          <div class="num">${due}<small> 题</small></div>
          <div class="small muted">${due ? `错题按 ${IV.join(' → ')} 天排期，连对 ${OUT_STREAK} 次出列` : '做错的题会自动排进这里'}</div>
          <div class="foot"><button class="btn sm block" data-act="review" ${due ? '' : 'disabled'}>${ico('refresh', 15)}<span>开始复习</span></button></div>
        </div>
        <div class="card mini-card">
          <div class="top-line"><h3>今日目标</h3><span class="badge ${tdone >= goal ? 'ok' : 'gray'}">${tdone}/${goal}</span></div>
          <div class="goal">
            <div class="ring">${ringSVG(tdone / goal, 64, 7, tdone >= goal ? 'var(--ok)' : 'var(--brand)')}<div class="val">${Math.min(100, pct(tdone / goal))}</div></div>
            <div class="txt">
              <b>${tdone >= goal ? '今天达标了' : `还差 ${goal - tdone} 题`}</b>
              <p>${tdone >= goal ? '保持手感，明天继续' : '目标可在设置里调整'}</p>
            </div>
          </div>
        </div>
      </aside>
    </div>

    <div class="sect"><h2>${SET_COUNT} 套等值卷</h2><span class="tiny muted">${bests.length ? `平均最佳 ${fmtScore(avg)} 分` : '还没做过'}</span></div>
    <div class="sets">
      ${Array.from({ length: SET_COUNT }, (_, i) => setCardHTML(i + 1)).join('')}
    </div>

    <div class="sect"><h2>章节掌握度</h2><a class="more" href="#stats">全部统计 →</a></div>
    <div class="card">
      <div class="topiclist">
        ${topicStats().map(t => {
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

    <div class="sect"><h2>快捷入口</h2></div>
    <div class="quick">
      <button data-act="quick" data-mode="obj"><span class="ic">${ico('target', 18)}</span><span>只刷选择题<small>${objCount()} 题 · 随机顺序</small></span></button>
      <button data-act="quick" data-mode="subj"><span class="ic">${ico('note', 18)}</span><span>只练主观题<small>${subjCount()} 题 · 对照自评</small></span></button>
      <button data-act="go" data-to="#wrong"><span class="ic">${ico('wrong', 18)}</span><span>错题本<small>${wrong ? wrong + ' 题待攻克' : '目前是空的'}</small></span></button>
      <button data-act="go" data-to="#bank"><span class="ic">${ico('search', 18)}</span><span>题库检索<small>按关键词找题、背题</small></span></button>
    </div>

    <footer>
      <b>问律</b> —— 每一问，都有规矩可循<br>
      题库来源：<b>砺儒云课堂「大数据伦理与法律期末练习汇总」</b> · ${TOTAL_Q} 题 / ${TOTAL_MARKS} 分<br>
      学习数据只存在本机浏览器，换设备请用「统计 → 导出备份」
      ${NOSTORE ? '<br><span style="color:var(--bad)">当前浏览器禁用了本地存储，成绩不会保留</span>' : ''}
    </footer>`;
}
