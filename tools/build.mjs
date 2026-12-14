// 构建：把 src/ 下的模板、样式、脚本和题库合并成一个可双击运行的单文件 HTML
// 用法：node tools/build.mjs [输出路径]
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const out = resolve(root, process.argv[2] || '大数据伦理与法律期末刷题.html');

const read = p => readFileSync(join(src, p), 'utf8');
const list = dir => readdirSync(join(src, dir)).filter(f => /\.(css|js)$/.test(f)).sort();

const cssFiles = list('css');
const jsFiles = list('js');
const css = cssFiles.map(f => `/* ---- ${f} ---- */\n${read(`css/${f}`).trim()}`).join('\n\n');
const js = jsFiles.map(f => read(`js/${f}`).trim()).join('\n\n');

if (/<\/script/i.test(js)) throw new Error('脚本里出现了 </script，会提前闭合标签');

const bankRaw = read('bank.json');
const bank = JSON.parse(bankRaw);
// 内联进 <script type="application/json">：转义所有 <，防止提前闭合或触发注释
const bankInline = bankRaw.replace(/</g, '\\u003c');

const total = bank.qs.length;
const marks = bank.qs.reduce((a, q) => a + (q.marks || 0), 0);

let html = read('template.html');
const put = (token, value) => {
  if (!html.includes(token)) throw new Error(`模板里找不到占位符 ${token}`);
  html = html.split(token).join(value);
};
put('/*{{CSS}}*/', css);
put('{{BANK}}', bankInline);
put('{{JS}}', js);
put('{{TOTAL_Q}}', String(total));
put('{{TOTAL_MARKS}}', String(marks));
put('{{SET_COUNT}}', String(bank.sets));

writeFileSync(out, html, 'utf8');

const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(0);
console.log(`已生成 ${out}`);
console.log(`样式 ${cssFiles.length} 个 · 脚本 ${jsFiles.length} 个 · 题库 ${total} 题 / ${marks} 分 · 体积 ${kb} KB`);
