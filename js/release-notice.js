import {VERSION} from './constants.js';
import {DATABASE_NAME} from './storage.js';
import {tr,toast} from './utils/helpers.js';
import {qcDialog} from './ui-components.js';

const releaseNotices = {
  '6.1.0': {
    title:['启程 6.1 · 全新体验','Qicheng 6.1 · What’s new'],
    items:[
      ['练习、题库和答题记录归入练习中心。沿页面路径可以返回任意上级。','Practice, question banks and answer history now share one center. Use the breadcrumbs to return to any parent page.'],
      ['管理页面采用分组列表，按钮和滑动开关在各处保持一致。','Grouped lists, consistent buttons and sliding switches make management pages easier to scan.'],
      ['恢复备份时可以逐项比较本机与导入内容，确认后再覆盖或删除。','Compare local and imported records before confirming replacements or deletions.'],
      ['首页星球沿轨道运行，彗星偶尔掠过。外观设置可开启低性能模式或纯色背景。','Planets orbit and occasional comets cross the home screen. Choose low-performance mode or a solid background in Appearance.'],
      ['首次进入需完成一次身份验证，姓名、年级和学校保存在本机。','Complete a one-time access check. Your name, grade and school stay on this device.']
    ]
  }
};

function showReleaseNotice(onDone) {
  const notice = releaseNotices[VERSION];
  const key = 'qicheng-release-notice:' + DATABASE_NAME + ':' + VERSION;
  let seen = false;
  try { seen = localStorage.getItem(key) === 'seen'; } catch { /* Private browsing may restrict storage. */ }
  if (!notice || seen) { onDone(); return; }

  const list = document.createElement('ul');
  for (const item of notice.items) {
    const row = document.createElement('li');
    row.textContent = tr(...item);
    list.append(row);
  }
  const dialog = qcDialog({
    title:tr(...notice.title),message:list,cancelLabel:null,
    confirmLabel:tr('开始体验','Get started'),
    onConfirm() {
      try { localStorage.setItem(key,'seen'); }
      catch { toast(tr('浏览器未能记住关闭状态。','Your browser could not remember this dismissal.')); }
    }
  });
  dialog.element.id = 'releaseNotice61';
  const sync = event => { if (event.key === key && event.newValue === 'seen') dialog.close(); };
  window.addEventListener('storage',sync);
  dialog.element.addEventListener('close',()=>{
    window.removeEventListener('storage',sync);
    dialog.element.remove();
    onDone();
  },{once:true});
  dialog.open();
}

export {showReleaseNotice};
