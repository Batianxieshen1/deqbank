// 从旧版单文件 HTML 里把内嵌题库抠出来，整理成 src/bank.json（每题一行，方便 diff 和手改）
// 用法：node tools/extract-bank.mjs [旧版HTML路径]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2] || resolve(root, 'backup/大数据伦理与法律期末刷题_原版.html');
const out = resolve(root, 'src/bank.json');

const html = readFileSync(src, 'utf8');
const m = html.match(/<script id="bank" type="application\/json">([\s\S]*?)<\/script>/);
if (!m) { console.error('没找到 <script id="bank">'); process.exit(1); }
const bank = JSON.parse(m[1]);

const qs = bank.qs;
const totalMarks = qs.reduce((a, q) => a + (q.marks || 0), 0);
const types = {};
const fields = new Set();
qs.forEach(q => {
  types[q.type] = (types[q.type] || 0) + 1;
  Object.keys(q).forEach(k => fields.add(k));
});

const meta = Object.assign({
  title: '大数据伦理与法律',
  source: '砺儒云课堂「大数据伦理与法律期末练习汇总」',
  version: 1
}, bank.meta || {}, { totalMarks });

const lines = [];
lines.push('{');
lines.push('  "meta": ' + JSON.stringify(meta) + ',');
lines.push('  "topics": [');
lines.push(bank.topics.map(t => '    ' + JSON.stringify(t)).join(',\n'));
lines.push('  ],');
lines.push('  "sets": ' + JSON.stringify(bank.sets) + ',');
lines.push('  "qs": [');
lines.push(qs.map(q => '    ' + JSON.stringify(q)).join(',\n'));
lines.push('  ]');
lines.push('}');

const text = lines.join('\n') + '\n';
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, text, 'utf8');

console.log('题库已写入', out);
console.log('题目数', qs.length, '总分', totalMarks, '套数', bank.sets);
console.log('题型分布', types);
console.log('字段', [...fields].join(', '));
console.log('含 </script 或 <!-- 片段:', /<\/script|<!--/.test(text));
