// 题库校验：改完 src/bank.json 先跑一遍，避免把坏数据打进成品
// 用法：node tools/validate-bank.mjs
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const bank = JSON.parse(readFileSync(resolve(root, 'src/bank.json'), 'utf8'));

const OBJ = ['single', 'multi', 'tf'];
const SUBJ = ['term', 'short', 'case'];   // 名词解释 / 简答 / 案例
const EXAM_MARKS = { single: 20, multi: 10, tf: 5, term: 9, short: 6, case: 50 };
const errs = [];
const warns = [];
const seen = new Set();

if (!Array.isArray(bank.qs) || !bank.qs.length) errs.push('qs 为空');
if (!Array.isArray(bank.topics) || !bank.topics.length) errs.push('topics 为空');
const topicKeys = new Set((bank.topics || []).map(t => t.k));

(bank.qs || []).forEach(q => {
  const id = `第 ${q.no} 题`;
  if (seen.has(q.no)) errs.push(`${id}：题号重复`);
  seen.add(q.no);
  if (!OBJ.concat(SUBJ).includes(q.type)) errs.push(`${id}：未知题型 ${q.type}`);
  if (!(q.set >= 1 && q.set <= bank.sets)) errs.push(`${id}：套号 ${q.set} 越界`);
  if (!q.text) errs.push(`${id}：缺题干`);
  if (!(q.marks > 0)) errs.push(`${id}：分值异常（${q.marks}）`);
  if (!topicKeys.has(q.topic)) errs.push(`${id}：章节 ${q.topic} 不在 topics 里`);

  if (OBJ.includes(q.type)) {
    if (q.type !== 'tf') {
      if (!Array.isArray(q.opts) || !q.opts.length) errs.push(`${id}：缺选项`);
      const keys = (q.opts || []).map(o => o.k);
      const ans = Array.isArray(q.ans) ? q.ans : [q.ans];
      ans.forEach(k => { if (!keys.includes(k)) errs.push(`${id}：答案 ${k} 不在选项里`); });
      if (q.type === 'single' && ans.length !== 1) errs.push(`${id}：单选答案应只有 1 个`);
    } else if (!['对', '错'].includes(q.ans)) {
      errs.push(`${id}：判断题答案应为「对」或「错」`);
    }
    if (!q.expl) warns.push(`${id}：缺解析`);
  } else {
    if (!Array.isArray(q.points) || !q.points.length) errs.push(`${id}：缺给分点`);
    else {
      const sum = q.points.reduce((a, p) => a + (p.w || 0), 0);
      if (Math.abs(sum - q.marks) > 0.05) warns.push(`${id}：给分点合计 ${sum.toFixed(2)}，分值 ${q.marks}`);
    }
    if (!q.ref) errs.push(`${id}：缺参考答案`);
  }
});

for (let s = 1; s <= bank.sets; s++) {
  const qs = bank.qs.filter(q => q.set === s);
  if (!qs.length) { errs.push(`第 ${s} 套没有题`); continue; }
  const sum = qs.reduce((a, q) => a + (q.marks || 0), 0);
  if (Math.abs(sum - 100) > 0.5) warns.push(`第 ${s} 套总分 ${sum.toFixed(1)}，不是 100`);
  // 题型分值对照真实考试：单选 20 / 多选 10 / 判断 5 / 名词解释 9 / 简答 6 / 案例 50
  const byType = {};
  qs.forEach(q => { byType[q.type] = (byType[q.type] || 0) + q.marks; });
  const bad = Object.keys(EXAM_MARKS).filter(k => Math.abs((byType[k] || 0) - EXAM_MARKS[k]) > 0.5);
  if (bad.length) {
    warns.push(`第 ${s} 套题型分值与考试不一致：` +
      bad.map(k => `${k} ${byType[k] || 0} 分（考试 ${EXAM_MARKS[k]} 分）`).join('、'));
  }
}

const total = bank.qs.reduce((a, q) => a + (q.marks || 0), 0);
console.log(`题目 ${bank.qs.length} 道 · 总分 ${total} · ${bank.sets} 套 · 章节 ${bank.topics.length} 个`);
if (warns.length) { console.log(`\n提示 ${warns.length} 条：`); warns.slice(0, 20).forEach(w => console.log('  - ' + w)); }
if (errs.length) {
  console.error(`\n错误 ${errs.length} 条：`);
  errs.slice(0, 40).forEach(e => console.error('  - ' + e));
  process.exit(1);
}
console.log('\n题库校验通过');
