import { $, $$, esc, tr, toast, uid } from '../utils/helpers.js';
import { storage } from '../storage.js';
import { ctx } from '../state.js';
import { confirmAction, go3 } from '../app.js';
import { getHomeCountdown } from './home.js';
import { readMainPlanEvent60 } from './planning60.js';
import { qcButton, qcChoice, qcDisclosure, qcEmpty, qcGroup, qcRow } from '../ui-components.js';

// Learning records have their own small keys. Calendar navigation is deliberately temporary.
const JOURNAL_LIMIT = 10000;
const JOURNAL_STATUSES = [
  ['perfect', '完美', 'Excellent', '完成全部任务', 'Completed everything'],
  ['good', '良好', 'Good', '完成大部分任务', 'Completed most things'],
  ['steady', '继续努力', 'Keep going', '平稳前行，继续积累', 'A steady day of progress'],
  ['low', '状态欠佳', 'A difficult day', '照顾自己，明天再来', 'Take care and begin again tomorrow']
];
let readingRecords = new Map(), dayRecords = new Map(), journalPreferences = {motto:''}, sortedReadingCache = null;
let journalWriteChain = Promise.resolve(), pendingWrites = new Set();
let calendarView = 'month', calendarAnchor = journalDateKey(), selectedDate = journalDateKey();
let journalCountdown;
const readingDrafts61 = new Map();
let readingVisible = 30, readingViewRoute61 = '', bindingAbort = null, calendarChoice61;
const READING_FIELDS = ['id','date','book','author','language','chapter','edition','pages','note'];

function journalDateKey(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}
function journalValidDate(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value+'T12:00:00');
  return Number.isFinite(date.getTime()) && journalDateKey(date) === value;
}
function journalShiftDate(key, days) {
  const date = new Date(key+'T12:00:00');
  date.setDate(date.getDate()+days);
  return journalDateKey(date);
}
function journalObject(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
function journalTimestamp(value) { return typeof value === 'string' && Number.isFinite(Date.parse(value)); }
function journalClone(value) { return value === null ? null : JSON.parse(JSON.stringify(value)); }
function journalStatus(status) { return JOURNAL_STATUSES.find(value => value[0] === status); }
function journalStatusLabel(status) { const item=journalStatus(status); return item?tr(item[1],item[2]):tr('尚未记录','Not recorded'); }
function validateJournalRecords(records) {
  if (!journalObject(records)) throw new Error('学习记录备份格式无效。');
  let readingCount=0, dayCount=0;
  for (const [key,value] of Object.entries(records)) {
    if (key === 'settings:journal') {
      if (!journalObject(value) || typeof value.motto !== 'string' || value.motto.length>120) throw new Error('日历标语格式无效。');
      continue;
    }
    if (!key.startsWith('journal:')) continue;
    let valid=false;
    if (key.startsWith('journal:reading:') && journalObject(value)) {
      readingCount++;
      const text=(field,max,required=false)=>typeof value[field]==='string' && value[field].length<=max && (!required||!!value[field].trim());
      const legacy=value.schemaVersion===undefined && Number.isInteger(value.startPage) && Number.isInteger(value.endPage) && value.startPage>=1 && value.endPage>=value.startPage && value.endPage<=1000000;
      const current=value.schemaVersion===2 && text('author',200,true) && text('language',80,true) && text('chapter',1000,true) && text('edition',200) && text('pages',200) && text('note',20000) && journalTimestamp(value.createdAt);
      valid=typeof value.id==='string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/.test(value.id) && key==='journal:reading:'+value.id && journalValidDate(value.date) && text('book',200,true) && (legacy||current) && journalTimestamp(value.updatedAt);
    } else if (key.startsWith('journal:day:') && journalObject(value)) {
      dayCount++;
      valid=journalValidDate(value.date) && key==='journal:day:'+value.date && !!journalStatus(value.status) && journalTimestamp(value.updatedAt);
    }
    if (!valid) throw new Error('学习记录无效：'+key);
  }
  if (readingCount>JOURNAL_LIMIT || dayCount>JOURNAL_LIMIT) throw new Error('学习记录数量超出上限（每类 10,000 条）。');
  return records;
}
const JOURNAL_SUMMARY_KEY521='meta:journal-overview';
function latestJournal521(values){return [...values].sort((a,b)=>(b.createdAt||b.updatedAt).localeCompare(a.createdAt||a.updatedAt)||b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id))[0]||null;}
async function initializeJournalSummary(){
  let overview=await storage.get(JOURNAL_SUMMARY_KEY521);
  if(!overview||overview.schemaVersion!==1){await initializeJournal();overview={schemaVersion:1,latest:getLatestReading()};await storage.set(JOURNAL_SUMMARY_KEY521,overview);}
  const today=journalDateKey(),keys=Array.from({length:5},(_,i)=>'journal:day:'+journalShiftDate(today,i-4));
  const days=await Promise.all(keys.map(key=>storage.get(key))),prefs=await storage.get('settings:journal');
  readingRecords=new Map(overview.latest?[[overview.latest.id,overview.latest]]:[]);dayRecords=new Map(days.filter(Boolean).map(day=>[day.date,day]));sortedReadingCache=null;journalPreferences=prefs||{motto:''};
}
async function initializeJournal(records) {
  let loaded=records;
  if (loaded===undefined) {
    const [entries,preferences]=await Promise.all([storage.getPrefix('journal:'),storage.get('settings:journal')]);
    loaded={...entries,...(preferences===undefined?{}:{'settings:journal':preferences})};
  }
  validateJournalRecords(loaded);
  const readings=new Map(), days=new Map();
  for (const [key,value] of Object.entries(loaded)) {
    if (key.startsWith('journal:reading:')) readings.set(value.id,journalClone(value));
    if (key.startsWith('journal:day:')) days.set(value.date,journalClone(value));
  }
  readingRecords=readings; dayRecords=days; sortedReadingCache=null;
  journalPreferences={motto:loaded['settings:journal']?.motto||''};
  readingDrafts61.clear(); readingVisible=30; readingViewRoute61='';
}
function journalWrite(operation) {
  const write=journalWriteChain.then(()=>{
    if (ctx.persistencePaused) throw new Error('请等待当前数据操作完成。');
    return operation();
  });
  journalWriteChain=write.catch(()=>{});
  pendingWrites.add(write);
  write.then(()=>pendingWrites.delete(write),()=>pendingWrites.delete(write));
  return write;
}
async function waitForJournalWrites() {
  // Include writes enqueued by the same interaction while a previous transaction completes.
  while (pendingWrites.size) await Promise.all([...pendingWrites]);
}
function saveReadingProgress(input) {
  const now=new Date().toISOString();
  const value={id:input.id||uid(),schemaVersion:2,date:input.date,...Object.fromEntries(READING_FIELDS.filter(key=>!['id','date'].includes(key)).map(key=>[key,String(input[key]??'').trim()])),createdAt:readingRecords.get(input.id)?.createdAt||readingRecords.get(input.id)?.updatedAt||now,updatedAt:now};
  validateJournalRecords({['journal:reading:'+value.id]:value});
  return journalWrite(async()=>{
    const prior=readingRecords.get(value.id);
    if (prior && READING_FIELDS.every(key=>prior[key]===value[key])) return journalClone(prior);
    if(prior)value.createdAt=prior.createdAt||prior.updatedAt;
    if (!readingRecords.has(value.id) && readingRecords.size>=JOURNAL_LIMIT) throw new Error('阅读记录已达到 10,000 条。');
    await storage.setMany({['journal:reading:'+value.id]:value,[JOURNAL_SUMMARY_KEY521]:{schemaVersion:1,latest:latestJournal521([...readingRecords.values()].filter(row=>row.id!==value.id).concat(value))}});
    readingRecords.set(value.id,journalClone(value)); sortedReadingCache=null;
    return journalClone(value);
  });
}
function deleteReadingProgress(id) {
  return journalWrite(async()=>{
    if (!readingRecords.has(id)) return false;
    await storage.setMany({[JOURNAL_SUMMARY_KEY521]:{schemaVersion:1,latest:latestJournal521([...readingRecords.values()].filter(row=>row.id!==id))}},['journal:reading:'+id]);
    readingRecords.delete(id); sortedReadingCache=null; return true;
  });
}
function journalSortedReadings() { return sortedReadingCache??=( [...readingRecords.values()].sort((a,b)=>(b.createdAt||b.updatedAt).localeCompare(a.createdAt||a.updatedAt)||b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id)) ); }
function getReadingProgress() { return journalSortedReadings().map(journalClone); }
function getLatestReading() { return journalClone(journalSortedReadings()[0]||null); }
function readingBookKey(book) { return String(book||'').replace(/[\uD800-\uDFFF]/gu,'\uFFFD').normalize('NFKC').replace(/\s+/g,'').toLocaleLowerCase(); }
function journalBookGroups61() {
  const books=new Map();
  for(const reading of journalSortedReadings()) {
    const key=readingBookKey(reading.book);
    if(!books.has(key))books.set(key,{key,title:reading.book,author:reading.author||'',language:reading.language||'',records:[]});
    books.get(key).records.push(reading);
  }
  return [...books.values()];
}
function getReadingBooks() { return journalBookGroups61().map(journalClone); }
function readingBookRoute61(key) {
  const encoded=encodeURIComponent(key).replace(/[!'()*]/g,char=>'%'+char.charCodeAt(0).toString(16).toUpperCase());
  return 'reading-book:'+encoded;
}
function journalBookForRoute61(route) {
  if(!route?.startsWith('reading-book:')) return null;
  let key;
  try { key=decodeURIComponent(route.slice('reading-book:'.length)); } catch { return null; }
  return journalBookGroups61().find(book=>book.key===key)||null;
}
function readingBookForRoute61(route) {
  const book=journalBookForRoute61(route);
  return book?{key:book.key,title:book.title}:null;
}
function getReadingIntegration(book,date=journalDateKey()) {
  const group=getReadingBooks().find(row=>row.key===readingBookKey(book));
  if(!group)return null;
  const rows=group.records.slice().sort((a,b)=>a.date.localeCompare(b.date)||(a.createdAt||a.updatedAt).localeCompare(b.createdAt||b.updatedAt));
  return {title:group.title,author:group.records.find(row=>row.author)?.author||'',language:group.records.find(row=>row.language)?.language||'',date:journalValidDate(date)?date:journalDateKey(),reflection:rows.filter(row=>row.note?.trim()).map(row=>row.date+(row.chapter?' · '+row.chapter:'')+'\n'+row.note.trim()).join('\n\n'),count:rows.length,noteCount:rows.filter(row=>row.note?.trim()).length};
}
function saveDailyStatus(date,status) {
  const value={date,status,updatedAt:new Date().toISOString()};
  validateJournalRecords({['journal:day:'+date]:value});
  return journalWrite(async()=>{
    if (!dayRecords.has(date) && dayRecords.size>=JOURNAL_LIMIT) throw new Error('状态记录已达到 10,000 条。');
    const previous=dayRecords.get(date);
    if (previous?.status===status) return journalClone(previous);
    const updated={...previous,...value};
    await storage.set('journal:day:'+date,updated);
    dayRecords.set(date,journalClone(updated)); return journalClone(updated);
  });
}
function deleteDailyStatus(date) {
  if (!journalValidDate(date)) throw new Error('日期无效。');
  return journalWrite(async()=>{
    if (!dayRecords.has(date)) return false;
    await storage.remove('journal:day:'+date); dayRecords.delete(date); return true;
  });
}
function saveJournalPreferences(patch) {
  return journalWrite(async()=>{
    const value={...journalPreferences,...patch};
    validateJournalRecords({'settings:journal':value});
    if (value.motto===journalPreferences.motto) return {...journalPreferences};
    await storage.set('settings:journal',value); journalPreferences=value; return {...value};
  });
}
function getRecentStatus(count=5,date=new Date()) {
  const end=journalDateKey(date), length=Math.max(1,Math.min(31,Math.floor(count)||5));
  return Array.from({length},(_,index)=>{
    const key=journalShiftDate(end,index-length+1), record=dayRecords.get(key);
    return {date:key,status:record?.status||null,updatedAt:record?.updatedAt||null};
  });
}
async function readHomeRecentStatus60(date=new Date()) {
  const days=await Promise.all(getRecentStatus(5,date).map(async ({date:key})=>{
    const record=await storage.get('journal:day:'+key);
    return {date:key,status:record?.status||null};
  }));
  return homeRecentStatusMarkup(date,days);
}
function homeRecentStatusMarkup(date=new Date(), days=getRecentStatus(5,date)) {
  const today=journalDateKey(date);
  return '<section class="home-status-board"><div class="home-section-title"><div><p class="eyebrow">'+tr('近五天自评','LAST FIVE DAYS')+'</p><h2>'+tr('当前学习状态','Learning status')+'</h2></div><button class="home-text-button" data-go3="calendar">'+tr('学习日历','Learning calendar')+' ↗</button></div><div class="home-status-days">'+days.map(day=>'<article class="home-status-day'+(day.date===today?' is-today':'')+'"><span>'+esc(day.date.slice(5).replace('-',' / '))+'</span><i class="journal-status-mark'+(day.status?' status-'+day.status:'')+'" aria-hidden="true"></i><strong>'+esc(journalStatusLabel(day.status))+'</strong><small>'+esc(day.date===today?tr('今天','Today'):new Date(day.date+'T12:00:00').toLocaleDateString(ctx.state.uiLang==='en'?'en':'zh-CN',{weekday:'short'}))+'</small></article>').join('')+'</div></section>';
}
function journalDateLabel(date,options={month:'long',day:'numeric',weekday:'long'}) {
  return new Date(date+'T12:00:00').toLocaleDateString(ctx.state.uiLang==='en'?'en':'zh-CN',options);
}
function getCalendarDays(view=calendarView,anchor=calendarAnchor) {
  if (!['month','week'].includes(view) || !journalValidDate(anchor)) throw new Error('日历日期无效。');
  const start=new Date(anchor+'T12:00:00');
  if (view==='month') start.setDate(1);
  start.setDate(start.getDate()-(start.getDay()+6)%7);
  return Array.from({length:view==='week'?7:42},(_,index)=>journalShiftDate(journalDateKey(start),index));
}
async function prepareJournalCalendar() {
  const event=await readMainPlanEvent60();
  journalCountdown=event?{name:event.title,date:event.date}:null;
}
function journalCalendarGrid() {
  const days=getCalendarDays(), countdown=journalCountdown===undefined?getHomeCountdown():journalCountdown, today=journalDateKey();
  const weekdays=ctx.state.uiLang==='en'?['Mon','Tue','Wed','Thu','Fri','Sat','Sun']:['一','二','三','四','五','六','日'];
  const cells=days.map(date=>{
    const record=dayRecords.get(date), isTarget=countdown?.date===date, outside=calendarView==='month'&&date.slice(0,7)!==calendarAnchor.slice(0,7);
    const label=journalDateLabel(date)+(isTarget?'，'+tr('倒计时目标日','countdown target')+' '+countdown.name:'')+'，'+journalStatusLabel(record?.status);
    return '<button class="journal-calendar-day'+(outside?' outside-month':'')+(date===today?' is-today':'')+(isTarget?' is-target':'')+(record?' has-status status-'+record.status:'')+'" type="button" role="gridcell" aria-label="'+esc(label)+'" aria-haspopup="dialog" aria-expanded="false" data-journal-date="'+date+'" tabindex="'+(date===(days.includes(selectedDate)?selectedDate:days.includes(today)?today:days[0])?'0':'-1')+'"><span class="journal-date-number">'+Number(date.slice(8))+'</span>'+(isTarget?'<span class="journal-target-label" title="'+esc(countdown.name)+'">'+tr('目标','Goal')+'</span>':'')+(record?'<span class="journal-day-state"><i class="journal-status-mark status-'+record.status+'" aria-hidden="true"></i><span>'+esc(journalStatusLabel(record.status))+'</span></span>':'')+'</button>';
  });
  const rows=Array.from({length:days.length/7},(_,index)=>'<div class="journal-calendar-week" role="row">'+cells.slice(index*7,index*7+7).join('')+'</div>').join('');
  return '<div class="journal-weekdays" aria-hidden="true">'+weekdays.map(day=>'<span>'+day+'</span>').join('')+'</div><div class="journal-calendar-grid" role="grid" aria-label="'+tr('学习日历，方向键选择日期','Learning calendar. Use arrow keys to choose a date.')+'">'+rows+'</div>';
}
function calendarPage() {
  const days=getCalendarDays(), month=journalDateLabel(calendarAnchor,{year:'numeric',month:'long'});
  const title=calendarView==='month'?month:journalDateLabel(days[0],{month:'short',day:'numeric'})+' — '+journalDateLabel(days[6],{month:'short',day:'numeric'});
  return '<div class="journal-page journal-calendar-page qc-scope" id="journalCalendarPage"><header class="journal-heading"><div><h1>'+tr('学习日历','Learning calendar')+'</h1></div></header><section class="journal-calendar-panel"><div class="journal-calendar-motto"><h2>'+esc(journalPreferences.motto||tr('今日事，今日毕。','Make today count.'))+'</h2><details><summary>'+tr('自定义鼓励','Your encouragement')+'</summary><form id="journalMottoForm"><label class="field"><span>'+tr('日历标语','Calendar message')+'</span><input name="motto" maxlength="120" value="'+esc(journalPreferences.motto)+'" placeholder="'+tr('今日事，今日毕。','Make today count.')+'"></label><button type="submit">'+tr('保存标语','Save message')+'</button></form></details></div><div class="journal-calendar-toolbar"><div class="journal-calendar-navigation"><button type="button" data-journal-period="-1" aria-label="'+tr('上一段日期','Previous period')+'">‹</button><h2 aria-live="polite">'+esc(title)+'</h2><button type="button" data-journal-period="1" aria-label="'+tr('下一段日期','Next period')+'">›</button><button type="button" class="journal-today-button" data-journal-today>'+tr('今天','Today')+'</button></div><div data-journal-calendar-choice61></div></div>'+journalCalendarGrid()+'<p class="journal-calendar-hint">'+tr('选择日期，记录或修改当天学习状态。','Choose a date to record or update your study reflection.')+'</p></section><div id="journalDayPopover" class="journal-popover" popover="auto" role="dialog" aria-modal="false" aria-labelledby="journalPopoverTitle" hidden></div></div>';
}
function journalBlankReading() { return {id:'',date:journalDateKey(),book:'',author:'',language:'',chapter:'',edition:'',pages:'',note:''}; }
function readingBookMeta61(book) { return [book.author,book.language].filter(Boolean).join(' · '); }
function readingForm61(draft, books) {
  const field=(name,label,max,required=false,type='text',placeholder='')=>
    '<label class="field'+(name==='chapter'?' reading-chapter52':'')+'"><span>'+tr(...label)+(required?' *':'')+'</span>'+
    '<input type="'+type+'" name="'+name+'" maxlength="'+max+'"'+(required?' required':'')+' value="'+esc(draft[name])+'"'+
    (name==='book'?' list="journalBookNames"':'')+' placeholder="'+esc(placeholder)+'"></label>';
  const title=tr(draft.id?'编辑阅读记录':'新增阅读记录',draft.id?'Edit reading entry':'New reading entry');
  return '<section class="journal-reading-entry" id="journalReadingEditor61"><h2>'+title+'</h2><form id="journalReadingForm">'+
    '<input type="hidden" name="id" value="'+esc(draft.id)+'"><div class="journal-reading-fields">'+
    field('date',['阅读日期','Reading date'],10,true,'date')+field('book',['书名','Book title'],200,true)+
    field('author',['作者','Author'],200,true)+field('language',['阅读语言','Reading language'],80,true)+
    field('chapter',['阅读章节','Chapters read'],1000,true)+field('edition',['书的版本','Edition'],200)+
    field('pages',['页码范围','Page range'],200,false,'text',tr('例如：12–30 页','For example: pages 12–30'))+'</div>'+
    '<datalist id="journalBookNames">'+books.map(book=>'<option value="'+esc(book.title)+'"></option>').join('')+'</datalist>'+
    '<label class="field"><span>'+tr('阅读小记','Reading note')+'</span><textarea name="note" rows="4" maxlength="20000">'+esc(draft.note)+'</textarea></label>'+
    '<div class="journal-form-actions"><button class="qc-button qc-button--primary" type="submit">'+tr('保存阅读记录','Save reading entry')+'</button>'+
    '<button class="qc-button" type="button" data-journal-reading-cancel>'+tr('取消','Cancel')+'</button></div></form></section>';
}
function progressPage(route=ctx.state.route) {
  if(route!==readingViewRoute61){readingVisible=30;readingViewRoute61=route;}
  const book=journalBookForRoute61(route), saved=readingDrafts61.get(route);
  const title=book?.title||(route.startsWith('reading-book:')?tr('未找到这本书的阅读记录','Reading book not found'):tr('阅读进度','Reading progress'));
  const header='<header class="journal-heading"><div><h1>'+esc(title)+'</h1>'+
    (book?'<p>'+esc(readingBookMeta61(book))+'</p>':'')+'</div></header>';
  const draft=saved?{...journalBlankReading(),...saved}:null;
  if(draft&&!draft.pages&&draft.startPage)draft.pages=draft.startPage+' – '+draft.endPage;
  return '<div class="journal-page journal-progress-page qc-scope" id="journalProgressPage">'+header+
    '<div class="reading-center-groups61" data-journal-reading-group61></div>'+
    '<p id="journalReadingFeedback" class="hint" role="status"></p>'+
    (draft?readingForm61(draft,journalBookGroups61()):'')+'</div>';
}
function openJournalReading61(route, book, row) {
  const existing=readingDrafts61.get(route);
  if(!existing||existing.id!==(row?.id||'')){
    const defaults=book?{book:book.title,author:book.author,language:book.language}:{};
    readingDrafts61.set(route,row?journalClone(row):{...journalBlankReading(),...defaults});
  }
  journalRefresh('journalProgressPage',progressPage,'#journalReadingForm [name="chapter"]');
  $('#journalReadingEditor61')?.scrollIntoView({block:'nearest'});
}
function journalReadingDetails61(row, route, book) {
  const detail=document.createElement('div');
  const meta=[row.author,row.language,row.edition].filter(Boolean).join(' · ');
  if(meta){const info=document.createElement('p');info.textContent=meta;detail.append(info);}
  if(row.note){const note=document.createElement('p');note.className='reading-note61';note.textContent=row.note;detail.append(note);}
  const actions=document.createElement('div');actions.className='actions';
  const edit=qcButton({label:tr('编辑','Edit'),onClick:()=>openJournalReading61(route,book,row)});
  edit.dataset.journalReadingEdit=row.id;
  const remove=qcButton({label:tr('删除','Delete'),variant:'quiet',onClick:()=>removeJournalReading61(route,row)});
  remove.dataset.journalReadingDelete=row.id;
  actions.append(edit,remove);detail.append(actions);
  const pages=row.pages||(row.startPage?row.startPage+' – '+row.endPage:'');
  return qcDisclosure({
    title:row.chapter||tr('旧版页码记录','Legacy page entry'),
    note:[row.date,pages].filter(Boolean).join(' · '),icon:'content',content:detail
  });
}
async function removeJournalReading61(route,row) {
  const confirmed=await confirmAction(tr('删除阅读记录','Delete reading entry'),
    tr('删除《'+row.book+'》在 '+row.date+' 的阅读记录？','Delete the entry for '+row.book+' on '+row.date+'?'),
    tr('删除记录','Delete entry'),{danger:true});
  if(!confirmed)return;
  try{
    await deleteReadingProgress(row.id);
    if(readingDrafts61.get(route)?.id===row.id)readingDrafts61.delete(route);
    if(ctx.state.route===route){
      if(!journalBookForRoute61(route))await go3('reading-progress');
      else journalRefresh('journalProgressPage',progressPage);
    }
    toast(tr('阅读记录已删除','Reading entry deleted'));
  }catch(error){toast(error.message);}
}
function bindJournalReadingList61(root,route) {
  const groupRoot=root.querySelector('[data-journal-reading-group61]');
  if(!groupRoot)return;
  const book=journalBookForRoute61(route);
  if(!book&&route.startsWith('reading-book:')){
    groupRoot.append(qcEmpty({title:tr('这本书暂无记录','No entries for this book'),
      action:qcButton({label:tr('查看全部书目','View all books'),onClick:()=>go3('reading-progress')})}));
    return;
  }
  const books=book?[]:journalBookGroups61();
  const actions=[qcButton({label:tr('新增阅读记录','New reading entry'),variant:'primary',icon:'plus',
    onClick:()=>openJournalReading61(route,book)})];
  actions[0].dataset.journalReadingNew61='';
  if(book)actions.push(qcButton({label:tr('整理为简历阅读经历','Create a resume reading experience'),variant:'quiet',
    onClick:()=>go3('learning')}));
  const entries=book?book.records:books;
  const rows=entries.slice(0,readingVisible).map(entry=>{
    if(book)return journalReadingDetails61(entry,route,book);
    const destination=readingBookRoute61(entry.key);
    const count=entry.records.length;
    return qcRow({title:entry.title,note:readingBookMeta61(entry),icon:'learning',
      status:count+tr(' 条记录',count===1?' entry':' entries'),href:'#route='+encodeURIComponent(destination),
      onNavigate:()=>go3(destination)});
  });
  groupRoot.append(qcGroup({title:book?tr('阅读记录','Reading entries'):tr('书目','Books'),actions,rows}));
  if(!rows.length)groupRoot.append(qcEmpty({title:tr('暂无阅读记录','No reading entries yet'),
    message:tr('新增一条记录，开始跟踪阅读进度。','Add an entry to start tracking your reading progress.')}));
  if(entries.length>readingVisible){
    const more=qcButton({label:book?tr('查看更多记录','Show more entries'):tr('查看更多书目','Show more books'),
      onClick:()=>{readingVisible+=30;journalRefresh('journalProgressPage',progressPage);}});
    more.dataset.journalReadingMore='';groupRoot.append(more);
  }
}
function journalPage() { return calendarPage(); }
function journalRefresh(id,markup,focus) {
  const container=$('#'+id);
  if (!container) return;
  container.outerHTML=markup(); bindJournalControls();
  if (focus) $(focus)?.focus({preventScroll:true});
}
function journalMovePeriod(direction) {
  if (calendarView==='week') calendarAnchor=journalShiftDate(calendarAnchor,direction*7);
  else {
    const date=new Date(calendarAnchor+'T12:00:00'); date.setDate(1); date.setMonth(date.getMonth()+direction);
    calendarAnchor=journalDateKey(date);
  }
  selectedDate=calendarAnchor;
  journalRefresh('journalCalendarPage',calendarPage,'[data-journal-period="'+direction+'"]');
}
function journalClosePopover(restoreFocus=true) {
  const panel=$('#journalDayPopover');
  if (!panel || panel.hidden) return;
  try { if (panel.matches(':popover-open')) panel.hidePopover(); } catch {}
  panel.hidden=true;
  $$('[data-journal-date]').forEach(button=>button.setAttribute('aria-expanded','false'));
  if (restoreFocus) $('[data-journal-date="'+selectedDate+'"]')?.focus({preventScroll:true});
}
function journalOpenDay(button) {
  const panel=$('#journalDayPopover'); if (!panel) return;
  selectedDate=button.dataset.journalDate;
  const date=selectedDate, current=dayRecords.get(date);
  $$('[data-journal-date]').forEach(day=>{day.setAttribute('aria-expanded',String(day===button));day.tabIndex=day===button?0:-1;});
  panel.innerHTML='<div class="journal-popover-heading"><div><p>'+esc(journalDateLabel(date))+'</p><h2 id="journalPopoverTitle">'+tr('当天学习状态','Daily study reflection')+'</h2></div>'+
    '<button type="button" data-journal-popover-close aria-label="'+tr('关闭当天学习状态','Close daily reflection')+'">×</button></div>'+
    '<div class="journal-status-options" role="group" aria-label="'+tr('评估当日学习状态','Reflect on your study day')+'">'+
    JOURNAL_STATUSES.map(([key,zh,en,description,english])=>{
      const active=current?.status===key;
      return '<button type="button" data-journal-status="'+key+'" aria-pressed="'+active+'">'+
        '<i class="journal-status-mark status-'+key+'" aria-hidden="true"></i><span><strong>'+tr(zh,en)+'</strong><small>'+tr(description,english)+'</small></span>'+
        '<span class="journal-status-check" aria-hidden="true">'+(active?'✓':'')+'</span></button>';
    }).join('')+'</div>'+
    '<p class="journal-reflection-feedback" role="alert"></p>'+
    '<div class="journal-day-actions">'+
    '<button type="button" data-calendar-tasks60>'+tr('每日任务','Daily tasks')+'</button>'+
    '<button type="button" data-calendar-plan60>'+tr('学习规划','Study plan')+'</button></div>'+
    (current?'<button class="journal-status-clear danger-button" type="button" data-journal-status-clear>'+tr('清除当天自评','Clear this reflection')+'</button>':'');
  panel.hidden=false;
  const rect=button.getBoundingClientRect(), width=Math.min(380,globalThis.innerWidth-24);
  panel.style.width=width+'px';
  panel.style.left=Math.max(12,Math.min(rect.left+rect.width/2-width/2,globalThis.innerWidth-width-12))+'px';
  panel.style.top='12px';
  try { if (panel.showPopover && !panel.matches(':popover-open')) panel.showPopover(); } catch {}
  const height=panel.getBoundingClientRect().height, below=rect.bottom+8, above=rect.top-height-8;
  panel.style.top=Math.max(12,Math.min(below+height<=globalThis.innerHeight-12?below:above>=12?above:globalThis.innerHeight-height-12,globalThis.innerHeight-height-12))+'px';
  panel.style.transformOrigin=below+height<=globalThis.innerHeight-12?'top center':'bottom center';
  panel.querySelector('[data-journal-popover-close]').onclick=()=>journalClosePopover();
  panel.querySelector('[data-calendar-tasks60]').onclick=()=>go3('tasks60');
  panel.querySelector('[data-calendar-plan60]').onclick=()=>go3('planning60');
  async function commitReflection(action,feedback) {
    const controls=[...panel.querySelectorAll('button')];
    controls.forEach(control=>control.disabled=true);
    try {
      await action();
      if(panel.isConnected&&selectedDate===date){
        journalClosePopover(false);
        journalRefresh('journalCalendarPage',calendarPage,'[data-journal-date="'+date+'"]');
      }
      toast(feedback);
    } catch(error) {
      const status=panel.querySelector('[role="alert"]');
      if(!panel.hidden&&status)status.textContent=error.message;
      else toast(error.message);
    } finally {
      controls.forEach(control=>control.disabled=false);
    }
  }
  panel.querySelectorAll('[data-journal-status]').forEach(choice=>choice.onclick=()=>
    commitReflection(()=>saveDailyStatus(date,choice.dataset.journalStatus),tr('当日状态已保存','Daily reflection saved')));
  const clear=panel.querySelector('[data-journal-status-clear]');
  if(clear)clear.onclick=async()=>{
    const confirmed=await confirmAction(tr('清除当天自评？','Clear this reflection?'),
      tr('将删除 '+date+' 的学习状态自评。','The study reflection for '+date+' will be removed.'),
      tr('清除自评','Clear reflection'),{danger:true});
    if(confirmed)await commitReflection(()=>deleteDailyStatus(date),tr('当天自评已清除','Daily reflection cleared'));
  };
  (panel.querySelector('[data-journal-status][aria-pressed=true]')||panel.querySelector('[data-journal-status]'))?.focus({preventScroll:true});
}
function bindJournalControls() {
  bindingAbort?.abort(); bindingAbort=null;
  calendarChoice61?.destroy(); calendarChoice61=null;
  const calendar=$('#journalCalendarPage'), progress=$('#journalProgressPage');
  if (!calendar && !progress) return;
  bindingAbort=new AbortController(); const signal=bindingAbort.signal;
  // These page-local links are replaced with the calendar/form, so bind them here too.
  (calendar||progress).querySelectorAll('[data-go3]').forEach(button=>button.onclick=()=>go3(button.dataset.go3));
  if (calendar) {
    const viewPicker=calendar.querySelector('[data-journal-calendar-choice61]');
    if(viewPicker){
      calendarChoice61=qcChoice({
        label:tr('日历视图','Calendar view'),value:calendarView,
        options:[{value:'week',label:tr('周','Week')},{value:'month',label:tr('月','Month')}],
        onChange:view=>{calendarView=view;journalRefresh('journalCalendarPage',calendarPage,'[data-journal-view="'+view+'"]');}
      });
      calendarChoice61.element.querySelectorAll('button').forEach(button=>button.dataset.journalView=button.dataset.value);
      viewPicker.append(calendarChoice61.element);
      calendarChoice61.refresh();
    }
    $$('[data-journal-period]').forEach(button=>button.onclick=()=>journalMovePeriod(Number(button.dataset.journalPeriod)));
    const today=$('[data-journal-today]');if(today)today.onclick=()=>{calendarAnchor=selectedDate=journalDateKey();journalRefresh('journalCalendarPage',calendarPage,'[data-journal-date="'+selectedDate+'"]');};
    $$('[data-journal-date]').forEach(button=>{
      button.onclick=()=>journalOpenDay(button);
      button.onkeydown=event=>{
        const distance={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];
        if (!distance) return; event.preventDefault();
        selectedDate=journalShiftDate(button.dataset.journalDate,distance);
        if (!getCalendarDays().includes(selectedDate)) {calendarAnchor=selectedDate;journalRefresh('journalCalendarPage',calendarPage,'[data-journal-date="'+selectedDate+'"]');}
        else {$$('[data-journal-date]').forEach(day=>day.tabIndex=day.dataset.journalDate===selectedDate?0:-1);$('[data-journal-date="'+selectedDate+'"]')?.focus({preventScroll:true});}
      };
    });
    const motto=$('#journalMottoForm');if(motto)motto.onsubmit=async event=>{event.preventDefault();try{await saveJournalPreferences({motto:motto.elements.motto.value.trim()});journalRefresh('journalCalendarPage',calendarPage);toast(tr('日历标语已保存','Calendar message saved'));}catch(error){toast(error.message);}};
    document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('#confirmDialog')?.open)journalClosePopover();},{signal});
    document.addEventListener('pointerdown',event=>{const panel=$('#journalDayPopover');if(panel&&!panel.hidden&&!panel.contains(event.target)&&!event.target.closest('[data-journal-date]'))journalClosePopover(false);},{signal});
    const panel=$('#journalDayPopover');panel?.addEventListener('toggle',event=>{if(event.newState==='closed'){panel.hidden=true;$$('[data-journal-date]').forEach(button=>button.setAttribute('aria-expanded','false'));}},{signal});
  }
  if(progress){
    const route=ctx.state.route,form=$('#journalReadingForm');
    bindJournalReadingList61(progress,route);
    if(!form)return;
    const values=()=>Object.fromEntries(READING_FIELDS.map(key=>[key,form.elements[key].value]));
    form.oninput=()=>readingDrafts61.set(route,values());
    form.onsubmit=async event=>{
      event.preventDefault();
      if(!form.reportValidity())return;
      const button=form.querySelector('[type="submit"]');button.disabled=true;
      try{
        const saved=await saveReadingProgress(values());
        readingDrafts61.delete(route);
        if(ctx.state.route!==route)return;
        const bookRoute=readingBookRoute61(readingBookKey(saved.book));
        if(route!=='reading-progress'&&route!==bookRoute)await go3(bookRoute);
        else journalRefresh('journalProgressPage',progressPage,'[data-journal-reading-new61]');
        const feedback=$('#journalReadingFeedback');if(feedback)feedback.textContent=tr('阅读记录已保存。','Reading saved.');
      }catch(error){toast(error.message);button.disabled=false;}
    };
    $('[data-journal-reading-cancel]').onclick=()=>{
      readingDrafts61.delete(route);
      journalRefresh('journalProgressPage',progressPage,'[data-journal-reading-new61]');
    };
  }
}

export { initializeJournal, validateJournalRecords, waitForJournalWrites, calendarPage, progressPage, journalPage, bindJournalControls, getReadingProgress, getLatestReading, getReadingBooks, getReadingIntegration, readingBookKey, saveReadingProgress, deleteReadingProgress, saveDailyStatus, deleteDailyStatus, saveJournalPreferences, homeRecentStatusMarkup, readHomeRecentStatus60, getRecentStatus, journalDateKey, journalValidDate, journalShiftDate, getCalendarDays };

export {initializeJournalSummary,prepareJournalCalendar,readingBookRoute61,readingBookForRoute61};
