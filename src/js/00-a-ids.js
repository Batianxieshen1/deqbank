"use strict";
/* ============================================================
   00a · 兜底修复
   有些「文件预览」（例如微信内置的文件查看器）会把 HTML 清洗一遍，
   id 被丢掉，脚本就再也找不到元素，页面只剩一个空壳。
   这里按 class 把 id 补回来；正常浏览器里这段什么都不做。
   ============================================================ */
const ID_HOOKS = {
  app: 'js-app', tabs: 'js-tabs', mnav: 'js-mnav', pbar: 'js-pbar',
  searchBtn: 'js-search', themeBtn: 'js-theme', moreBtn: 'js-more',
  drawer: 'js-drawer', scrim: 'js-scrim', modal: 'js-modal', toast: 'js-toast',
  importFile: 'js-import', sheetFab: 'js-fab', sheetFabN: 'js-fabn', bank: 'js-bank'
};
function restoreIds(){
  let fixed = 0;
  Object.keys(ID_HOOKS).forEach(id => {
    if (document.getElementById(id)) return;
    const n = document.querySelector('.' + ID_HOOKS[id]);
    if (n) { n.id = id; fixed++; }
  });
  return fixed;
}
const IDS_FIXED = restoreIds();

/* Object.fromEntries 的老内核替身（Chrome 73 / Safari 12.1 以下没有） */
const toMap = pairs => {
  const o = {};
  pairs.forEach(p => { o[p[0]] = p[1]; });
  return o;
};
