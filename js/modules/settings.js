import {showQichengDialog} from '../utils/browser-dialog.js';
import {modularBackupMarkup54,bindModularBackup54} from '../modular-backup54.js';
import {applyCelestialTheme,getCelestialAppearance,applyCelestialAppearance,persistCelestialAppearance} from '../celestial-motion.js';
import {qcChoice,qcGroup,qcRow,qcSwitch} from '../ui-components.js';
import {uiIcon53} from '../ui53.js';
import {settingsSections61,routeHref61,plainNavigationClick61} from '../navigation61.js';
import {loadFeature53} from '../features53.js';
import {deviceSettings53,isLite53,saveDeviceSettings53} from '../runtime53.js';
import {tasks} from '../tasks.js';
import {parseTaskFile} from '../json-tasks.js';
import {storageStatusMarkup521,bindStorageStatus521} from '../storage-status.js';
import {clearApplicationCache52} from '../local-files52.js';
import { $, $$, esc, tr, toast, download } from '../utils/helpers.js';
import { VERSION, UI_THEMES3 } from '../constants.js';
import { scheduleSave } from '../autosave.js';
import { clearAll, openBackupText, saveAllLocal } from '../backup.js';
import {flushRows60} from '../workbench-data60.js';
import { render, go3, confirmAction } from '../app.js';
import { pwa } from '../pwa.js';
import { ctx } from '../state.js';
import { RESOURCE_EXAMPLES } from '../data.js';
import {getResourceVersions,importResourceJSON,updateResources} from '../resources.js';
import { bindMarkdown31 } from './markdown.js';
import { exportFile } from './export.js';
import { homeSettingsMarkup } from './home.js';
import {transferMarkup,bindTransferControls} from '../transfer.js';
let settingsResourceStatus = '';
let appearanceControls = [];
let appearanceHost;

function bindAppearanceSettings61() {
  const host = $('#appearanceSettings61');
  if (host === appearanceHost) return;
  appearanceControls.forEach(control=>control.destroy());
  appearanceControls = [];
  appearanceHost = host;
  if (!host) return;

  const themeLabel = tr('外观主题','Theme');
  const languageLabel = tr('界面语言','Language');
  const theme = qcChoice({
    label:themeLabel, options:UI_THEMES3.map(([value,zh,en])=>({value,label:tr(zh,en)})),
    value:ctx.state.theme, onChange(value){
      if (ctx.busy) { theme.setValue(ctx.state.theme); return; }
      ctx.state.theme = value;
      scheduleSave();
      applyCelestialTheme(value);
    }
  });
  const language = qcChoice({
    label:languageLabel, options:[{value:'zh',label:'中文'},{value:'en',label:'English'}],
    value:ctx.state.uiLang, onChange(value){
      if (ctx.busy) { language.setValue(ctx.state.uiLang); return; }
      ctx.state.uiLang = value;
      scheduleSave();
      render();
      document.querySelector('#appearanceSettings61 [data-setting-language="'+value+'"]')?.focus({preventScroll:true});
    }
  });
  theme.element.querySelectorAll('button').forEach(button=>{button.dataset.settingTheme = button.dataset.value;});
  language.element.querySelectorAll('button').forEach(button=>{button.dataset.settingLanguage = button.dataset.value;});
  const preferences = getCelestialAppearance();
  const status = document.createElement('p');
  status.className = 'qc-error';
  status.setAttribute('role','status');
  const appearanceSwitch = (key,label,note) => {
    const control = qcSwitch({
      label,note,value:preferences[key],
      onChange(value){applyCelestialAppearance(key,value);},
      persist(value){persistCelestialAppearance(key,value);status.textContent = '';},
      onError(){status.textContent = tr('无法保存设备偏好，请检查浏览器的存储设置。','Could not save on this device. Check your browser storage settings.');}
    });
    control.input.dataset.visualPreference = key;
    return control;
  };
  const low = appearanceSwitch('low',tr('低性能模式','Low-performance mode'),tr('使用静态星图，减少界面动画。','Keep the atlas still and reduce interface motion.'));
  const solid = appearanceSwitch('solid',tr('纯色背景模式','Solid background mode'),tr('使用纯色背景，关闭星图。','Use a solid background without the atlas.'));
  appearanceControls.push(theme,language,low,solid);
  host.append(
    qcGroup({title:tr('主题与语言','Theme & language'), rows:[
      qcRow({title:themeLabel,control:theme}),qcRow({title:languageLabel,control:language})
    ]}),
    qcGroup({title:tr('视觉效果','Visual effects'), rows:[low,solid]}),
    status
  );
  theme.refresh();
  language.refresh();
}

function resourceGuideMarkup() {
  const samples=[['classic','典籍 JSON','Classics JSON'],['quotes','每日一句 JSON','Quotes JSON'],['schedule','考试日程 JSON','Exam schedule JSON']];
  return '<details class="resource-guide"><summary>'+tr('资源样例','Resource examples')+'</summary><p>'+
    tr('选择符合样例格式的 UTF-8 JSON 文件。导入会校验已有版本和记录。','Choose a UTF-8 JSON file in one of these formats. Import checks existing versions and records.')+'</p><div class="actions">'+
    samples.map(([id,zh,en])=>'<button data-resource-sample="'+id+'">'+tr(zh,en)+'</button>').join('')+'</div></details>';
}
function settingsResourceMarkup() {
  const v=getResourceVersions();
  return '<section class="settings-section" id="resourceSettings"><h2>'+tr('学习资源','Learning resources')+'</h2><p class="hint">'+tr('只有主动点击在线获取才访问资源更新清单。已安装资源永久保存在本机，可完全离线使用。','Resource updates run only when requested. Installed resources remain available offline.')+'</p><div class="resource-list">'+'<div><span>'+tr('中华文化典籍','Chinese classics')+'</span><span>'+v.classics.length+tr(' 部入口',' study pages')+'</span></div><div><span>'+tr('每日一句','Daily quotes')+'</span><span>'+(v.quotes?.count||0)+tr(' 句',' quotes')+'</span></div><div><span>'+tr('院校考试日程','University examinations')+'</span><span>'+(v.examSchedule?.count||0)+tr(' 项安排',' events')+'</span></div></div><div class="actions"><button data-resource-import>'+tr('导入典籍、每日一句或考试日程','Import classics, quotes or exam schedules')+'</button><button class="primary" data-resource-update>'+tr('在线获取最新版资源','Get latest resources online')+'</button></div><input type="file" id="resourceJSONInput" accept=".json,application/json" hidden><p id="resourceResult" class="hint" role="status">'+esc(settingsResourceStatus)+'</p>'+resourceGuideMarkup()+'</section>';
}
function settingsPage() {
  const v=getResourceVersions();
  const versions=[['启程系统','v'+VERSION],...v.banks.filter(b=>['english-grammar','english-vocabulary','chinese-ancient-culture','chinese-usage'].includes(b.id)).map(b=>[b.name+tr(' · 最新更新',' · Updated'),b.updatedAt?new Date(b.updatedAt).toLocaleDateString(ctx.state.uiLang==='en'?'en':'zh-CN',{timeZone:'Asia/Shanghai'}):tr('未提供更新时间','Update date unavailable')])];
  return '<div class="settings-page"><header class="explore-heading"><h1>'+tr('设置','Settings')+'</h1></header><section class="settings-section settings-appearance61"><h2 class="settings-sr61">'+tr('外观与语言','Appearance & language')+'</h2><div class="qc-scope" id="appearanceSettings61"></div></section>'+homeSettingsMarkup()+'<section class="settings-section"><h2>'+tr('Markdown 数据工具','Markdown tools')+'</h2><div class="actions"><button data-md-import31>'+tr('Markdown 导入','Import Markdown')+'</button><button data-md-template31>'+tr('下载 Markdown 样板','Download template')+'</button><button data-settings-md-export>'+tr('Markdown 下载 / 导出','Export Markdown')+'</button></div></section>'+settingsResourceMarkup()+'<section class="settings-section"><h2>'+tr('备份与恢复','Backup and recovery')+'</h2><button data-go3="safety60">'+tr('打开数据与存储中心','Open data and storage')+'</button></section>'+storageStatusMarkup521()+transferMarkup()+modularBackupMarkup54()+'<section class="settings-section"><h2>'+tr('安装与离线','Install & offline')+'</h2><p data-pwa-status role="status"></p><div class="actions"><button data-pwa-install></button><button data-pwa-check>检查应用新版本</button><button data-pwa-refresh hidden>'+tr('保存并更新应用','Save & update app')+'</button><button id="settingsOfflineGuide">'+tr('离线说明','Offline guide')+'</button></div><p class="hint" data-pwa-update-status role="status"></p></section><details class="settings-section"><summary>'+tr('高级工具','Advanced tools')+'</summary><p class="hint">'+tr('可编辑 HTML 副本包含程序、资料和已安装资源，适合独立离线留档。它使用独立资料空间，不与原 PWA 持续同步，也不会自动更新。日常备份或设备接力请使用“导入与导出”的分模块备份。','An editable HTML copy bundles the app, materials and installed resources for standalone offline use. It has a separate workspace and does not sync or update with the PWA. Use the complete JSON above for routine backups and transfers.')+'</p><div class="actions"><button data-action="offlineCopy">'+tr('导出可编辑 HTML 副本','Export editable HTML copy')+'</button><button id="settingsBackupText">'+tr('备份文本','Backup text')+'</button><button data-cache-clear52>'+tr('清除程序缓存','Clear application cache')+'</button><button class="danger-button" data-backup-clear>'+tr('清除本地数据','Clear local data')+'</button></div></details><footer class="settings-versions"><h2>'+tr('版本信息','Versions')+'</h2><dl>'+versions.map(([label,version])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(version)+'</dd></div>').join('')+'</dl></footer></div>';
}
function openSettings(first=false,focusResources=false) {
  return go3(focusResources?'settings:learning':'settings');
}
function bindSettingsControls() {
  bindStorageStatus521();
  bindTransferControls();
  bindSettingsNavigation53();
  bindModularBackup54();
  bindAppearanceSettings61();
  if(!$('#resourceSettings'))return;
  bindMarkdown31();
  $('[data-settings-md-export]').onclick=()=>exportFile('md');
  $('[data-backup-clear]').onclick=clearAll;$('[data-cache-clear52]').onclick=clearApplicationCache52;$('#settingsBackupText').onclick=openBackupText;$('#settingsOfflineGuide').onclick=openOfflineGuide;
  $('[data-resource-import]').onclick=()=>{if(!ctx.busy)$('#resourceJSONInput').click();};
  $('#resourceJSONInput').onchange=async event=>{
    const file=event.target.files[0];if(!file||ctx.busy)return;ctx.busy=true;
    const task=tasks.start('预检题库与资源文件');
    try{
      if(file.size>12*1024*1024)throw new Error('资源文件超过 12 MB。');
      const parsed=await parseTaskFile(file,task);task.stage('验证数据与检测冲突');
      if(parsed?.patch||parsed?.bank) {
        task.succeed(tr('已读取题库文件','Question file read'));
        ctx.busy=false;
        if(await go3('question-bank')) await (await loadFeature53('learning')).openBankImport61(parsed);
        return;
      } else {
        const result=await importResourceJSON(parsed);
        settingsResourceStatus=tr('已导入并保存到本机：','Imported and saved locally: ')+(result.book?.title||(result.examSchedule?tr('考试日程','Exam schedule'):tr('每日一句','Daily quotes')));
      }
    }
    catch(error){task.fail(error);settingsResourceStatus=tr('导入失败，格式可能存在错误，旧数据已保留。请核对 JSON 格式、题型与答案字段：','Import failed. The format may be incorrect; existing data is kept. Check JSON, question types and answers: ')+error.message;}
    finally{
      if(task.state.status==='running')task.succeed('资源校验完成。');
      ctx.busy=false;
      if(ctx.state.route.startsWith('settings')){
        render();
        $('#resourceSettings')?.scrollIntoView({block:'start'});
      }
    }
  };
  $('[data-resource-update]').onclick=async()=>{
    if(ctx.busy)return;ctx.busy=true;$('[data-resource-update]').disabled=true;$('[data-resource-import]').disabled=true;$('#resourceResult').textContent=tr('正在获取并校验资源…','Downloading and validating resources…');
    try{const result=await updateResources(undefined,{confirm:async summaries=>confirmAction('确认资源更新？',summaries.join('\n\n'),'提交更新')});settingsResourceStatus=result.updated.length?tr('已更新并保存到本机：','Updated and saved locally: ')+result.updated.join('、'):tr('已安装资源均为最新版本。','Installed resources are up to date.');}
    catch(error){settingsResourceStatus=tr('更新失败，旧版资源已保留：','Update failed; existing resources kept: ')+error.message;}
    finally{ctx.busy=false;render();$('#resourceSettings')?.scrollIntoView({block:'start'});}
  };
  $$('[data-resource-sample]').forEach(b=>b.onclick=()=>{
    const kind=b.dataset.resourceSample;
    const sample=RESOURCE_EXAMPLES.samples[kind];download(JSON.stringify(sample.data,null,2)+'\n','application/json;charset=utf-8',sample.filename);
  });
}
function openOfflineGuide () {
  let dialog = $ ('#offlineHelp');
  if (! dialog) {
    dialog = document.createElement ('dialog');
    dialog.id = 'offlineHelp';
    document.body.append (dialog);
  }
  dialog.innerHTML = '<h2>' + tr ('离线使用说明', 'Offline guide') + '</h2><p>' + tr ('首次联网打开后，在设置中看到“离线资源已就绪”，即可断网启动。安装后可从主屏幕或桌面独立打开。',
  'After your first online visit, wait for Ready for offline use in Settings. You can then launch without internet, including from the installed app.') +
  '</p><p>' + tr ('运行资料保存在当前浏览器与安装地址下。清除网站数据或更换设备后，可在「数据与存储」中从已同步的外部文件夹或完整 JSON 恢复。', 'The working database belongs to this browser and address. Restore a verified folder or full JSON backup in Data and storage after changing devices or clearing site data.') +
  '</p><p>' + tr ('编辑个人资料后，点击“保存进度”或按 Ctrl / ⌘ + S。离开前确认本机保存状态；外部副本的同步状态可在“数据与存储”查看。', 'Save workspace edits with Save progress or Ctrl / Command + S. Check the local save status before leaving and the folder status in Data and storage.') +
  '</p><p>' + tr ('菜单 → 设置 → 导入与导出，选择个人资料 JSON、学习中心 JSON 或附件 ZIP。可分别上传或一并上传；校验与确认后提交，失败保留原数据。', 'Settings → Import & export offers separate profile JSON, learning JSON and attachments ZIP. Select modules and confirm the import preview.') +
  '</p><p>' + tr ('招生网站、百科与地图数据来源等外部链接需要联网。院校资料、地图、编辑、预览、导出与备份可离线使用。', 'External admissions websites, encyclopedias and source links need internet. Built-in university information, maps, editing, previews, exports and backups work offline.') +
  '</p><p>' + tr ('可编辑 HTML 副本仍会完整打包程序和资料，方便留档；它不是可安装的 PWA。JSON 是日常备份的推荐方式。', 'Editable HTML copies still bundle the app and your materials. Use modular JSON and ZIP backups for routine backups; HTML copies are standalone documents.') +
  '</p><button id="closeOfflineGuide">' + tr ('关闭', 'Close') + '</button>';
  showQichengDialog(dialog);
  $ ('#closeOfflineGuide').onclick = () => dialog.close ();
}
export { settingsPage, openSettings, openOfflineGuide, bindSettingsControls };

const settingsCategories53=settingsSections61;
function selectSettingsCategory53(category){
  if(settingsCategories53.some(([key])=>key===category))return go3('settings:'+category);
}
function bindSettingsNavigation53(){
 const root=document.querySelector('.settings-page');if(!root||!root.children||root.querySelector('.settings-layout53'))return;root.classList.add('settings-page53');
 const children=[...root.children].filter(node=>node.tagName!=='HEADER'),layout=document.createElement('div'),nav=document.createElement('nav'),pane=document.createElement('div');layout.className='settings-layout53';nav.className='settings-nav53';nav.setAttribute('aria-label',tr('设置分类','Settings categories'));pane.className='settings-pane53';pane.id='settingsPane53';
 const panels=new Map(settingsCategories53.map(([key])=>{const node=document.createElement('div');node.dataset.settingsPanel53=key;pane.append(node);return[key,node];}));
 children.forEach((node,index)=>{let category='storage';if(index===0)category='appearance';else if(node.id==='homeSettings')category='navigation';else if(node.id==='resourceSettings')category='learning';else if(node.id==='modularBackup54'||node.querySelector('[data-md-import31]'))category='importexport';else if(node.querySelector('[data-pwa-status]'))category='updates';else if(node.classList.contains('settings-versions'))category='about';panels.get(category).append(node);});
 const cacheAction=panels.get('storage').querySelector('[data-cache-clear52]');
 const updatesActions=panels.get('updates').querySelector('.actions');
 if(cacheAction&&updatesActions)updatesActions.append(cacheAction);
 const active=ctx.state.route.split(':')[1]||'appearance';
 for(const [key,zh,en] of settingsCategories53){
  const link=document.createElement('a');link.href=routeHref61('settings:'+key);link.className='qc-button qc-button--quiet';link.dataset.settingsCategory53=key;
  link.innerHTML=uiIcon53({appearance:'palette',navigation:'navigation',storage:'storage',importexport:'folder',learning:'learning',updates:'updates',about:'about'}[key])+'<span>'+tr(zh,en)+'</span>';
  if(key===active)link.setAttribute('aria-current','page');
  nav.append(link);
 }
 nav.classList.add('qc-scope');
 for(const [key,panel] of panels) panel.hidden=key!==active;
 const appearance=document.createElement('section');appearance.className='settings-section';appearance.innerHTML='<h2>'+tr('界面布局','Interface layout')+'</h2><label class="field"><span>'+tr('当前设备偏好','Layout on this device')+'</span><select id="runMode53"><option value="auto">'+tr('自动选择','Automatic')+'</option><option value="full">'+tr('完整版','Full')+'</option><option value="lite">'+tr('精简版','Compact')+'</option></select></label><p class="hint">'+(isLite53()?tr('当前为精简版。空间不足时可审阅简历。','Compact layout is active. Resumes can be reviewed in a smaller workspace.'):tr('当前为完整版。','Full layout is active.'))+'</p>';panels.get('appearance').append(appearance);
 const navigation=document.createElement('section');navigation.className='settings-section';navigation.innerHTML='<h2>启动与首页</h2><label class="field"><span>默认启动页面</span><select id="startRoute53"><option value="home">首页</option><option value="quiz">练习中心</option><option value="resumes">简历管理中心</option><option value="reading">阅读扩展</option><option value="learning-review">错题与收藏</option></select></label><label class="check"><input id="homeCards53" type="checkbox">显示首页学习状态卡片</label>';panels.get('navigation').prepend(navigation);
 bindBrowserModeSettings(navigation);
 const learning=document.createElement('section');learning.className='settings-section';learning.innerHTML='<h2>默认练习偏好</h2><label class="field"><span>默认每组题数（1—200）</span><input id="defaultPractice53" type="number" min="1" max="200" step="1"></label><p class="hint">每组开始前仍可临时调整题数，不改变已开始的练习。</p><button data-go3="question-bank">打开题库管理</button>';panels.get('learning').prepend(learning);
 const about=document.createElement('section');about.className='settings-section';about.innerHTML='<h2>关于启程</h2><p>启程是一方陪伴你走向梦想的学习与成长工作台：在这里整理经历、打磨简历、记录阅读与练习，也把心仪的院校放在目光所及之处。资料保存在自己的设备上，离线时也能安心积累，让每一次认真都有迹可循，让每一分努力都有处安放。愿你不因路远而迟疑，不因步小而停歇，带着好奇与勇气，奔赴属于自己的辽阔。加油，下一程的风景，正等你亲自抵达。</p><button id="aboutOffline53">离线与数据说明</button>';panels.get('about').prepend(about);
 const updates=document.createElement('p');updates.className='hint';updates.textContent=tr('当前版本 '+VERSION+'。发现新版时可选择稍后。准备好后，可下载并保存进度后更新。','Version '+VERSION+'. Choose Later when a new version is offered. Download it and save your progress when you are ready to update.');panels.get('updates').append(updates);
 layout.append(nav,pane);root.append(layout);
 root.querySelectorAll('[data-settings-category53]').forEach(link=>link.onclick=event=>{if(!plainNavigationClick61(event))return;event.preventDefault();void selectSettingsCategory53(link.dataset.settingsCategory53);});
 const mode=root.querySelector('#runMode53'),start=root.querySelector('#startRoute53'),count=root.querySelector('#defaultPractice53'),cards=root.querySelector('#homeCards53');mode.value=deviceSettings53.mode;start.value=deviceSettings53.startRoute;count.value=deviceSettings53.practiceSize;cards.checked=deviceSettings53.homeCards;
 const change=(node,patch)=>{node.onchange=async()=>{node.disabled=true;try{await saveDeviceSettings53(patch());render();}catch(error){toast(error.message);node.disabled=false;}};};change(mode,()=>({mode:mode.value}));change(start,()=>({startRoute:start.value}));change(count,()=>({practiceSize:Number(count.value)}));change(cards,()=>({homeCards:cards.checked}));root.querySelector('#aboutOffline53').onclick=openOfflineGuide;

}
function bindBrowserModeSettings(navigation) {
 const startup = window.QichengStartup;
 if (!startup) return;
 const section = document.createElement('section');
 section.className = 'settings-section';
 const options = [
  ['auto',tr('自动适配（默认）','Automatic (default)')],
  ['standard',tr('标准模式','Standard')],
  ['compat',tr('兼容模式','Compatibility')]
 ];
 const active = options.find(([value]) => value === startup.effective)[1];
 section.innerHTML = '<h2>'+tr('运行模式','Browser mode')+'</h2><label class="field"><span>'+tr('浏览器适配','Browser support')+'</span><select id="browserMode602" aria-describedby="browserModeHint602">'+
   options.map(([value,label])=>'<option value="'+value+'">'+label+'</option>').join('')+'</select></label><p class="hint" id="browserModeHint602">'+
   tr('当前使用','Active mode: ')+active+tr('。切换时会保存进度并重新加载。三个模式共用本机资料。','. Changing modes saves progress and reloads the app. All modes share local data.')+'</p><p role="status" data-browser-mode-status></p>';
 navigation.after(section);
 const control = section.querySelector('select');
 const status = section.querySelector('[data-browser-mode-status]');
 control.value = startup.getMode();
 control.onchange = async () => {
   const value = control.value;
   if (ctx.busy || ctx.persistencePaused || ctx.uploadBusy) {
     status.textContent = tr('请等待当前操作完成后再切换。','Wait for the current operation before changing modes.');
     control.value = startup.getMode();
     return;
   }
   control.disabled = true;
   status.textContent = tr('正在保存进度…','Saving progress…');
   try {
     await Promise.all([saveAllLocal(), flushRows60()]);
     startup.setMode(value);
     location.reload();
   } catch (error) {
     status.textContent = tr('未能切换运行模式。','Could not change browser mode. ') + error.message;
     control.value = startup.getMode();
     control.disabled = false;
   }
 };
}
export {selectSettingsCategory53,settingsCategories53};
