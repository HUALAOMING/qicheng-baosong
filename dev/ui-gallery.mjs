import {qcButton, qcStatus, qcSwitch, qcChoice, qcGroup, qcRow, qcBreadcrumb, qcMenu, qcDialog, qcField, qcCheckbox, qcSlider, qcEmpty, qcIcon, qcDisclosure} from '../js/ui-components.js';
const state = {theme:'pudding',lang:'zh',motion:true,notice:false,committed:true,failNext:false};
const memory = new Map(); // Deliberately never localStorage, IndexedDB or Service Worker.
let disposables = [];
const n = (tag,cls,text) => {const e=document.createElement(tag);e.className=cls||'';if(text!==undefined)e.textContent=text;return e;};
const t = (zh,en) => state.lang==='zh'?zh:en;
function track(controller) {disposables.push(controller);return controller;}
function render() {
 disposables.forEach(c=>c.destroy?.());disposables=[];
 document.documentElement.lang=state.lang==='zh'?'zh-CN':'en';
 const root=document.getElementById('gallery');root.replaceChildren();
 const shell=n('div','gallery-shell'),aside=n('aside','gallery-sidebar'),brand=n('div','gallery-brand');
 const logo=n('img');logo.src='../assets/icons/icon.svg';logo.alt='';logo.width=40;logo.height=40;brand.append(logo,n('span','','启程 Qicheng'));
 aside.append(brand,n('p','',t('设计基础工程\n组件与交互样本','Design foundation\nComponents & interactions')));
 const links=n('nav');links.setAttribute('aria-label',t('组件目录','Component index'));
 const sections=[['foundations','palette','基础样式','Foundations'],['lists','learning','分组列表','Grouped lists'],['controls','design','控件与状态','Controls & states'],['navigation','navigation','路径与导航','Paths & navigation'],['feedback','about','表单与反馈','Forms & feedback']];
 sections.forEach(([id,icon,zh,en])=>{const a=n('a');a.href='#'+id;a.append(qcIcon(icon),n('span','',t(zh,en)));links.append(a);});
 aside.append(links,n('span','gallery-version',t('6.1 · 第一阶段\n基于 6.0.2 · 仅供开发验收','6.1 · Phase I\nBased on 6.0.2 · Development only')));
 const main=n('main','gallery-main');main.id='main';main.tabIndex=-1;const toolbar=n('div','gallery-toolbar');
 toolbar.append(qcStatus(t('独立样本 · 仅内存数据','Isolated samples · In-memory data')));
 const theme=track(qcChoice({label:t('主题','Theme'),value:state.theme,options:[{value:'pudding',label:t('浅色','Light')},{value:'obsidian',label:t('深色','Dark')}],onChange:value=>{state.theme=value;applyTheme();}}));
 const language=track(qcChoice({label:t('界面语言','Language'),value:state.lang,options:[{value:'zh',label:'中文'},{value:'en',label:'English'}],onChange:value=>{state.lang=value;render();}}));
 const tools=n('div','gallery-actions');tools.append(theme.element,language.element);toolbar.append(tools);main.append(toolbar);
 const header=n('header','gallery-header');header.append(n('h1','',t('设计基础 · 让每一步清晰一致','Design foundation. Every step, considered.')),n('p','',t('暖金与琥珀，清楚的层级，熟悉的操作。以下组件可直接复用于启程，所有示例均可交互。','Warm gold and amber. Clear hierarchy and familiar controls. Reusable Qicheng components, ready to interact with.')));main.append(header);
 function section(id,zh,en,noteZh,noteEn) {const e=n('section','gallery-section');e.id=id;const head=n('header');head.append(n('h2','',t(zh,en)),n('p','',t(noteZh,noteEn)));e.append(head);main.append(e);return e;}
 const foundation=section('foundations','基础样式','Foundations','颜色有语义，排版有层级','Semantic color. Deliberate typography.');
 const samples=n('div','gallery-samples');
 [['页面','Canvas','--qc-bg'],['容器','Surface','--qc-surface'],['强调','Accent','--qc-accent-bg'],['成功','Success','--qc-success'],['警告','Warning','--qc-warning'],['危险','Danger','--qc-danger']].forEach(([zh,en,token])=>{const e=n('div','gallery-swatch'),color=n('div','gallery-swatch-color');color.style.background=`var(${token})`;e.append(color,n('span','',t(zh,en)));samples.append(e);});foundation.append(samples);
 const types=n('div','gallery-type');[['标题','Title','--qc-text-title','32'],['小节标题','Section','--qc-text-xl','24'],['正文','Body','--qc-text-md','16'],['辅助信息','Supporting','--qc-text-sm','14']].forEach(([zh,en,token,size])=>{const e=n('span','',t(zh,en));e.style.fontSize=`var(${token})`;e.append(n('small','',size));types.append(e);});foundation.append(types);
 const lists=section('lists','同类记录，归于一组','Related records, one group','操作放在组标题，详情按需展开','Group-level actions. Details on demand.');const listGrid=n('div','gallery-grid');lists.append(listGrid);
 const announce=n('p','gallery-live');announce.setAttribute('role','status');announce.setAttribute('aria-atomic','true');const say=text=>{announce.textContent=text;};
 const questionRows=[['近代史专题','Modern history','24 道题 · 最近练习于今天','24 questions · Practiced today'],['英语语法精练','English grammar','18 道题 · 尚未开始','18 questions · Ready to start']].map(([zh,en,metaZh,metaEn])=>qcRow({title:t(zh,en),note:t(metaZh,metaEn),icon:'learning',href:'#navigation',status:t('进入','Open'),onNavigate:()=>say(t('已打开示例题库','Sample question bank opened'))}));
 listGrid.append(qcGroup({title:t('题库','Question banks'),actions:[qcButton({label:t('导入','Import'),variant:'quiet',icon:'plus',onClick:()=>say(t('导入示例已就绪','Sample import ready'))})],rows:questionRows}));
 const fileRows=[qcRow({title:t('面试准备','Interview preparation'),note:t('文件夹 · 3 个项目','Folder · 3 items'),icon:'folder',href:'#navigation',onNavigate:()=>say(t('已进入示例文件夹','Sample folder opened'))}),qcRow({title:t('学习资料.pdf','Study notes.pdf'),note:'PDF · 1.2 MB',icon:'file',status:t('原件在本机','Available locally')})];
 fileRows.push(qcDisclosure({title:t('文件信息','File information'),note:t('按需查看详细信息','Show details when needed'),icon:'about',content:t('示例文件 · 本机可用 · 引用完整','Sample file · Available locally · References complete')}));
 listGrid.append(qcGroup({title:t('文件','Files'),actions:[qcButton({label:t('新建','New'),variant:'quiet',icon:'plus',onClick:()=>say(t('已新建示例文件夹','Sample folder created'))})],rows:fileRows}));
 const controls=section('controls','控件与状态','Controls & states','选择、设置与提交，各有语义','Selection, settings and submission have distinct roles.');const controlGrid=n('div','gallery-grid');controls.append(controlGrid);
 const motion=track(qcSwitch({label:t('界面动态','Interface motion'),note:t('即时反馈，提交到内存适配器','Immediate feedback, committed to a memory adapter'),icon:'spark',value:state.motion,onChange:value=>{state.motion=value;},persist:async value=>{if(state.failNext){state.failNext=false;throw Error(t('未保存，请重试','Could not save. Try again.'));}memory.set('motion',value);say(t('设置已提交到内存','Setting committed to memory'));},onError:error=>say(error.message)}));
 const notice=track(qcSwitch({label:t('学习提醒','Study reminders'),value:state.notice,onChange:v=>{state.notice=v;say(t('提醒设置已更新','Reminder setting updated'));}}));
 const unavailable=track(qcSwitch({label:t('受限设置','Unavailable setting'),note:t('此状态不可更改','This setting cannot be changed'),value:true,disabled:true}));
 const densityLabel=t('列表布局','List layout');
 const density=track(qcChoice({label:densityLabel,options:[
   {value:'regular',label:t('标准','Standard')},{value:'compact',label:t('紧凑','Compact')}
 ],value:memory.get('density')||'regular',onChange:value=>memory.set('density',value)}));
 controlGrid.append(qcGroup({title:t('设置列表','Settings list'),rows:[
   qcRow({title:densityLabel,control:density}),motion,notice,unavailable
 ]}));
 const other=n('div','gallery-stack');controlGrid.append(other);const buttonExamples=n('div');buttonExamples.append(n('span','gallery-label',t('按钮','Buttons')));const actions=n('div','gallery-actions');actions.append(qcButton({label:t('保存进度','Save progress'),variant:'primary',onClick:()=>say(t('示例进度已保存','Sample progress saved'))}),qcButton({label:t('次要操作','Secondary'),onClick:()=>say(t('已执行示例操作','Sample action completed'))}),qcButton({label:t('暂不可用','Unavailable'),disabled:true}));buttonExamples.append(actions);other.append(buttonExamples);
 const check=qcCheckbox({label:t('选中这份资料','Select this file'),onChange:v=>say(t(v?'已选中资料':'已取消选择',v?'File selected':'Selection cleared'))});other.append(check.element);
 const statusRow=n('div','gallery-actions');statusRow.append(qcStatus(t('已保存','Saved'),'success'),qcStatus(t('待保存','Unsaved'),'warning'),qcStatus(t('保存失败','Save failed'),'danger'));other.append(statusRow);
 const navigation=section('navigation','知道所在，也知道如何返回','Know where you are. Find your way back.','完整路径 · 保留路由与历史接口','Full paths · Routing and history hooks');
 const pathItems=()=>[{label:t('工作台','Workbench'),href:'#foundations'},{label:t('学习中心','Learning'),href:'#lists'},{label:t('题库管理','Question banks'),href:'#lists'},{label:t('历史专题','History topics'),href:'#lists'},{label:t('近代史专题：思想与社会变迁','Modern history: ideas and social change'),href:'#navigation'}];
 const path=qcBreadcrumb({items:pathItems(),label:t('路径','Path'),maxVisible:4,onNavigate:item=>say(t('返回：','Back to: ')+item.label),onBack:()=>say(t('历史返回接口已调用','History callback invoked')),onUp:item=>say(t('上一级：','Parent: ')+item.label)});navigation.append(path.element);
 const navControls=n('div','gallery-actions');navControls.style.marginTop='var(--qc-space-3)';navControls.append(qcButton({label:t('返回','Back'),icon:'back',onClick:()=>path.back()}),qcButton({label:t('上一级','Up one level'),icon:'up',onClick:()=>path.up()}));navigation.append(navControls);
 const panels=[n('div','gallery-panel',t('题库内容与记录展示在这里。','Question bank content and records appear here.')),n('div','gallery-panel',t('本周完成 3 组示例练习。','Three sample sessions completed this week.'))];
 const tabs=track(qcChoice({label:t('题库内部导航','Question bank sections'),kind:'tabs',value:'content',options:[{value:'content',label:t('内容','Content')},{value:'activity',label:t('学习记录','Activity')}],panels}));tabs.element.style.marginTop='var(--qc-space-5)';navigation.append(tabs.element,...panels);
 const feedback=section('feedback','输入明确，反馈及时','Clear input. Timely feedback.','菜单与弹窗支持键盘，危险操作需要确认','Keyboard-ready menus and dialogs. Confirm destructive actions.');const formGrid=n('div','gallery-grid');feedback.append(formGrid);const form=n('div','gallery-stack');formGrid.append(form);
 const title=qcField({label:t('文件夹名称','Folder name'),name:'folderName',value:t('面试准备','Interview preparation'),hint:t('显示在文件列表与完整路径中','Shown in file lists and paths')});form.append(title.element);
 const select=qcField({label:t('排序方式','Sort order'),name:'sortOrder',value:'name',options:[{value:'name',label:t('按名称','By name')},{value:'date',label:t('按更新时间','By updated date')}],onChange:()=>say(t('排序已更新','Sort order updated'))});form.append(select.element);
 const slider=qcSlider({label:t('阅读字号','Reading size'),min:14,max:32,value:18,onChange:v=>say(t('字号：','Text size: ')+v)});form.append(slider.element);
 const dialogs=n('div','gallery-stack');formGrid.append(dialogs);
 const confirm=track(qcDialog({title:t('保存示例更改？','Save sample changes?'),message:t('此操作仅更新当前 Gallery 的内存状态。','This updates only the current Gallery memory state.'),confirmLabel:t('保存','Save'),cancelLabel:t('取消','Cancel'),onConfirm:()=>say(t('示例更改已确认','Sample changes confirmed'))}));
 const danger=track(qcDialog({title:t('移除这份示例资料？','Remove this sample file?'),message:t('确认后移除示例记录。真实文件和个人资料不受影响。','Confirm to remove the sample record. Personal files and data are unaffected.'),confirmLabel:t('移除示例','Remove sample'),cancelLabel:t('保留','Keep'),danger:true,onConfirm:()=>say(t('示例资料已移除','Sample file removed'))}));
 const info=track(qcDialog({title:t('版本公告','Release notes'),message:t('管理页面现在使用统一的分组列表。','Management pages now use grouped lists.'),cancelLabel:null,confirmLabel:t('开始体验','Get started')}));
 const menu=track(qcMenu({label:t('文件操作','File actions'),items:[{label:t('重命名','Rename'),icon:'edit',onSelect:()=>{title.control.focus();say(t('请输入新名称','Enter a new name'));}},{label:t('移除示例','Remove sample'),icon:'close',danger:true,onSelect:()=>danger.open()}]}));
 const dialogActions=n('div','gallery-actions');const openConfirm=qcButton({label:t('确认弹窗','Confirmation'),onClick:()=>confirm.open()});const openDanger=qcButton({label:t('危险操作','Destructive action'),onClick:()=>danger.open()});dialogActions.append(menu.element,openConfirm,openDanger);dialogs.append(dialogActions);
 dialogActions.append(qcButton({label:t('版本公告','Release notes'),onClick:()=>info.open()}));
 dialogs.append(qcEmpty({title:t('还没有学习笔记','No study notes yet'),message:t('把值得回看的想法，留在这里。','Keep ideas you would like to revisit.'),action:qcButton({label:t('创建示例笔记','Create sample note'),onClick:()=>say(t('已创建示例笔记','Sample note created'))})}));
 const icons=n('div','gallery-icons');['folder','file','learning','search','edit','plus','check','right','storage','updates','palette'].forEach(id=>icons.append(qcIcon(id)));feedback.append(icons,announce);
 main.append(n('footer','gallery-footer',t('第一阶段交付 · 原生 HTML / CSS / JavaScript · 无在线字体与图标依赖','Phase I delivery · Native HTML / CSS / JavaScript · No online fonts or icon dependencies')));
 shell.append(aside,main);root.append(shell);applyTheme();theme.refresh();language.refresh();tabs.refresh();
 window.qcGallery={state,memory,motion,notice,unavailable,theme,language,tabs,path,title,select,slider,menu,confirm,danger,say,openConfirm,openDanger};
}
function applyTheme() {document.body.dataset.theme=state.theme;document.documentElement.style.colorScheme=state.theme==='obsidian'?'dark':'light';document.querySelector('meta[name="theme-color"]').content=state.theme==='obsidian'?'#17181b':'#f7f6f2';}
render();
