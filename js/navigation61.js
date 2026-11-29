import {NAV3} from './constants.js';
import {tr} from './utils/helpers.js';
import {qcGroup,qcIcon,qcRow} from './ui-components.js';

const centers61 = [
  ['home','首页','Home','home'],
  ['explore','学习中心','Learning center','learning'],
  ['information','信息录入','Personal information','edit'],
  ['materials','资料中心','Materials','folder'],
  ['resumes','简历管理','Resumes','content'],
  ['dashboard','数据看板','Dashboard','chart'],
  ['universities','院校与考试','Universities & exams','globe'],
  ['settings','设置','Settings','design']
];
const practiceSections61 = [
  ['quiz','普通练习','Practice','learning'],
  ['training60','专项与模拟','Focused & timed','design'],
  ['learning-review','错题与收藏','Mistakes & saved','check'],
  ['question-bank','题库管理','Question banks','folder'],
  ['quiz-history','答题记录','History','content'],
  ['practice-dashboard','练习统计','Statistics','chart']
];
const planSections61 = [
  ['planning60','阶段规划','Stages','navigation'],
  ['tasks60','待办任务','Tasks','check'],
  ['focus60','专注学习','Focus','updates'],
  ['calendar','学习日历','Calendar','calendar']
];
const settingsSections61 = [
  ['appearance','外观与语言','Appearance & language'],
  ['navigation','启动与导航','Startup & navigation'],
  ['learning','学习与资源','Learning & resources'],
  ['storage','数据与存储','Data & storage'],
  ['importexport','导入与导出','Import & export'],
  ['updates','更新与离线','Updates & offline'],
  ['about','关于启程','About Qicheng']
];
const learningEntries61 = [
  ['quiz','练习中心','Practice center','learning','普通练习、专项训练、题库与历史','Practice sessions, question banks and results'],
  ['planning60','学习规划','Study plan','navigation','阶段、待办、专注与学习日历','Stages, tasks, focus and calendar'],
  ['reading','阅读中心','Reading center','learning','典籍与阅读进度','Classics and reading progress'],
  ['self-introductions','自我介绍','Self introductions','content','管理文稿与演练版本','Manage scripts and rehearsal versions']
];
const infoEntries61 = [
  ['profile','个人基本信息','Basic information','content'],
  ['education','教育经历','Education','learning'],
  ['statement','个人陈述','Personal statement','edit'],
  ['academics','语言能力','Languages','learning'],
  ['scores','考试成绩','Exam results','chart'],
  ['sort-awards','个人荣誉','Honors & awards','spark'],
  ['sort-experiences','个人经历','Experience','content'],
  ['sort-practices','社会实践','Social practice','content'],
  ['achievements','个人成果','Personal projects','spark'],
  ['learning','阅读与学习经历','Reading experience','learning','用于个人资料和简历','For personal records and resumes'],
  ['custom','自定义图文','Custom content','edit']
];
const materialEntries61 = [
  ['files','文件管理','Files','folder'],
  ['images','图片管理','Images','palette'],
  ['my-resumes','上传的简历','Uploaded resumes','content'],
  ['outputs','导出文件','Exported files','download'],
  ['archive','资料打包','File archive','folder']
];
const schoolEntries61 = [
  ['schools','目标院校与地图','Universities & map','navigation'],
  ['exam-calendar','考试信息','Examination calendar','calendar']
];
const management61 = {
  awards:'sort-awards', experiences:'sort-experiences', practices:'sort-practices'
};
const unfiledRouteId61='~';
const alias61 = new Map([['backup','settings:importexport'],['learning-stats','practice-dashboard'],['exams','scores']]);
const routeRows61 = [
  ...NAV3.flatMap(group=>group.items), ...centers61,...learningEntries61,...planSections61,
  ...practiceSections61,...infoEntries61,...materialEntries61,...schoolEntries61,
  ['export-center','导出中心','Export center'],['reading-progress','阅读进度','Reading progress'],
  ['daily-quote','每日一句','Daily quote'],['safety60','备份与恢复','Backup & recovery'],
  ['studio','简历编辑','Resume editor']
];
const routeLabels61 = new Map(routeRows61.map(([route,zh,en])=>[route,[zh,en]]));
const routePart61 = '[A-Za-z0-9._~%\\-]+';
const complexRoutes61 = new RegExp('^(?:(?:classic|introduction|reading-book|resume-editor|resume-review|quiz-history|school):'+routePart61+'|question:'+routePart61+'/'+routePart61+'|question-bank:(?:(?:subject|bank)/'+routePart61+'|pack/'+routePart61+'/'+routePart61+')|(?:files|images|my-resumes):(?:folder|item)/'+routePart61+')$');

function canonicalRoute61(route) { return alias61.get(route)||route; }
function knownRoute61(route) {
  if (typeof route!=='string'||!route.length||route.length>2000) return false;
  if (routeLabels61.has(route)||alias61.has(route)) return true;
  if (route.startsWith('settings:')) return settingsSections61.some(([key])=>'settings:'+key===route);
  if (route.startsWith('school:')&&route.slice(7).trim()) {
    try {decodeURIComponent(route);return true;} catch {return false;}
  }
  if (!complexRoutes61.test(route)) return false;
  try {decodeURIComponent(route);return true;} catch {return false;}
}
function routeHref61(route) { return '#route='+encodeURIComponent(route); }
function routeFromHash61(hash) {
  if (!hash?.startsWith('#route=')) return null;
  try {
    const route=decodeURIComponent(hash.slice(7));
    return knownRoute61(route)?route:null;
  } catch {return null;}
}
function navArea61(route) {
  const key=route.split(':')[0];
  if (practiceSections61.some(([id])=>id===key)||key==='question') return 'practice';
  if (planSections61.some(([id])=>id===key)) return 'plan';
  if (['reading','reading-progress','reading-book','classic'].includes(key)) return 'reading';
  return null;
}
function navCenter61(route) {
  const key=route.split(':')[0];
  if (navArea61(route)||['explore','self-introductions','introduction'].includes(key)) return 'explore';
  if (infoEntries61.some(([id])=>id===key)||Object.hasOwn(management61,key)||key==='information') return 'information';
  if (materialEntries61.some(([id])=>id===key)||key==='materials') return 'materials';
  if (['resumes','resume-editor','resume-review','export-center','studio'].includes(key)) return 'resumes';
  if (['universities','schools','school','exam-calendar'].includes(key)) return 'universities';
  if (['settings','backup','safety60'].includes(key)) return 'settings';
  if (key==='dashboard') return 'dashboard';
  return 'home';
}
function routePath61(route, {state={},classic,readingBook,introduction,introductionLabel,practice}={}) {
  const key=route.split(':')[0];
  let id='';
  try {if(route.includes(':')) id=decodeURIComponent(route.slice(route.indexOf(':')+1));} catch { /* Historical malformed names get a generic label. */ }
  const item=(url,name)=>({route:url,href:routeHref61(url),label:name||tr(...(routeLabels61.get(url)||[url,url]))});
  const center=navCenter61(route);
  const path=[item(center)];
  const add=(url,name)=>{if(path[path.length-1].route===url){if(name)path[path.length-1].label=name;}else path.push(item(url,name));};
  const area=navArea61(route);
  if (area==='practice') {
    add('quiz',tr('练习中心','Practice center'));
    const segments=practice?.(route);
    if (segments?.length) for(const step of segments) add(step.route,step.label||tr(step.zh,step.en));
    else if (key==='question') {add('question-bank');add(route,tr('题目详情','Question details'));}
    else if(route!=='quiz') add(route);
    return path;
  }
  if(area==='plan') {add('planning60',tr('学习规划','Study plan'));if(key!== 'planning60') add(route);return path;}
  if(area==='reading') {
    add('reading',tr('阅读中心','Reading center'));
    if (key==='reading-progress'||key==='reading-book') add('reading-progress');
    if (key==='reading-book') add(route,readingBook?.(route)?.title||tr('阅读记录','Reading record'));
    if (key==='classic') add(route,classic?.(id)?.title||tr('典籍','Classic'));
    return path;
  }
  if(key==='introduction') {
    add('self-introductions');
    const draft=introduction?.(route);
    add(route,draft?introductionLabel?.(draft)||draft.title:tr('文稿详情','Script details'));
  } else if(key==='resume-editor'||key==='resume-review') {
    add(route,state.versions?.find(version=>version.id===id)?.name||tr('简历版本','Resume version'));
  } else if(key==='school') {
    add('schools');
    add(route,id);
  } else if(Object.hasOwn(management61,key)) {
    add(management61[key]);
    add(route,state[key]?.find(record=>record.id===state.editing?.[key])?.title||tr('录入与编辑','Add & edit'));
  } else if(['files','images','my-resumes'].includes(key)&&id) {
    add(key);
    const slash=id.indexOf('/');
    const entityId=id.slice(slash+1);
    if(id.startsWith('folder/')) add(route,state.assetFolders?.find(folder=>folder.id===entityId)?.name||tr('未分类','Unfiled'));
    else {
      const file=state.assets?.find(asset=>asset.id===entityId);
      const folder=state.assetFolders?.find(entry=>entry.id===file?.folderId);
      if(file) add(key+':folder/'+(folder?encodeURIComponent(folder.id):unfiledRouteId61),folder?.name||tr('未分类','Unfiled'));
      add(route,file?.name||tr('文件详情','File details'));
    }
  } else if(key==='settings'&&id) {
    const category=settingsSections61.find(([name])=>name===id);
    if(category) add(route,tr(category[1],category[2]));
  } else if(key==='safety60') {
    add('settings:storage',tr('数据与存储','Data & storage'));
    add(route);
  } else if(route!==center) add(route);
  return path;
}
function navigationMenu61(route,go) {
  if(route==='reading')return null;
  const area=navArea61(route);
  const key=route.split(':')[0];
  const selected=key==='question'?'question-bank':key==='reading-book'?'reading-progress':key==='classic'?'reading':key;
  const menus={
    practice:[tr('练习中心栏目','Practice center sections'),practiceSections61],
    plan:[tr('学习规划栏目','Study plan sections'),planSections61],
    reading:[tr('阅读中心栏目','Reading center sections'),[['reading','书目','Books','learning'],['reading-progress','阅读进度','Reading progress','content']]],
    records:[tr('管理记录','Manage records'),[[management61[key]||key,'浏览与排序','Browse & sort','content'],[Object.keys(management61).find(name=>management61[name]===key)||key,'录入与编辑','Add & edit','edit']]],
    resumes:[tr('简历管理栏目','Resume sections'),[['resumes','简历版本','Versions','content'],['export-center','导出中心','Export center','download']]]
  };
  const menu=menus[area]||(Object.hasOwn(management61,key)||Object.values(management61).includes(key)?menus.records:['resumes','export-center'].includes(key)?menus.resumes:null);
  if (!menu) return null;
  const nav=document.createElement('nav');
  nav.className='qc-scope qc-section-nav61';
  nav.setAttribute('aria-label',menu[0]);
  for (const [target,zh,en,icon] of menu[1]) {
    const link=document.createElement('a');
    link.className='qc-button qc-button--quiet';
    link.href=routeHref61(target);
    link.append(qcIcon(icon),document.createTextNode(tr(zh,en)));
    if(target===selected) link.setAttribute('aria-current','page');
    link.addEventListener('click',event=>{if(plainNavigationClick61(event)){event.preventDefault();void go(target);}});
    nav.append(link);
  }
  return nav;
}
function plainNavigationClick61(event) {
  return event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey;
}
function centerPage61(route,additional='') {
  const [,zh,en]=centers61.find(([id])=>id===route);
  return '<div class="explore-center"><header class="explore-heading"><h1>'+tr(zh,en)+'</h1></header><div class="qc-scope" data-center-content61></div>'+additional+'</div>';
}
function fillCenter61(host,route,go) {
  const entries={explore:learningEntries61, information:infoEntries61, materials:materialEntries61, universities:schoolEntries61}[route];
  if(!host||!entries) return;
  const rows=group=>group.map(([id,zh,en,icon,noteZh,noteEn])=>qcRow({
    title:tr(zh,en),note:noteZh?tr(noteZh,noteEn):undefined,icon,href:routeHref61(id),onNavigate:()=>go(id)
  }));
  if(route==='information') {
    host.append(qcGroup({title:tr('个人资料','Profile'),rows:rows(entries.slice(0,5))}),
      qcGroup({title:tr('材料与经历','Records & experience'),rows:rows(entries.slice(5))}));
  } else {
    const titles={explore:tr('学习工具','Learning tools'),materials:tr('资料库','Library'),universities:tr('院校信息','University information')};
    host.append(qcGroup({title:titles[route],rows:rows(entries)}));
  }
}
export {centers61,settingsSections61,unfiledRouteId61,canonicalRoute61,knownRoute61,routeHref61,routeFromHash61,navArea61,navCenter61,routePath61,navigationMenu61,plainNavigationClick61,centerPage61,fillCenter61};
