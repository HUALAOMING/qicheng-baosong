import {showQichengDialog} from './utils/browser-dialog.js';
import {reviewDue60,reviewHistory60,learningDay60} from './learning-metrics60.js';
import {storage} from './storage.js';
import {ctx} from './state.js';
import {$,$$,esc,uid,toast,download,tr} from './utils/helpers.js';
import {RESOURCE_EXAMPLES,loadRouteData} from './data.js';
import {copyQuizBrief531,downloadQuizInstructions531} from './ai-instructions52.js';
import {practiceBankRoute61,practiceHistoryRoute61,parsePracticeRoute61} from './practice-route61.js';
import {qcGroup,qcRow,qcButton,qcDisclosure,qcMenu,qcEmpty,qcChoice} from './ui-components.js';
import {trainingReportMarkup60,bindTrainingReport60} from './modules/training60.js';
import {render,go3,confirmAction} from './app.js';
import {tasks} from './tasks.js';
import {parseTaskFile} from './json-tasks.js';
import {initializeResources,listPracticeBankSummaries,listImportedQuizPackSummaries,createPracticeBank,deletePracticeBank,moveImportedQuizPack,deleteImportedQuizPack,readQuestion,createQuestion,updateQuestion,deleteQuestion,queryQuestions,queryPracticeQuestions,listPracticeSubjects,exportPracticeQuestionBank,ensureManualQuestionPack,getQuestionLearning,saveQuestionNote,exportQuestionBank,prepareResourceImport,applyPreparedResourceImport,resourceImportSummary,validateQuizBank} from './resources.js';
import {quizAttemptCount60,startReview53,quizMarkKey,protectedQuestionIds53,quizHomeSummary53,updateExternalProtected53,refreshQuizMarks53,prepareQuizHistory61,quizHistoryDetail61,quizHistoryTitle61} from './modules/quiz.js';

const learn53={route:'',source:'',offset:0,query:'',subject:'',scope:'wrong',folder:'',days:7,marks:[],folders:[],history:[],rows:[],nextOffset:null,detail:null,protected:new Set(),noteData:null,stats:null};
const bankViewFilters61=new Map();
let bankMenu61=[];
const noteDrafts53=new Map(),learningPending53=new Set(),noteLoads53=new Map();
let noteHostBindings53=new WeakMap(),noteGeneration53=0;
const identity53=(bankId,id)=>JSON.stringify([bankId,id]);
const pendingMark53=m=>m.reviewPending??m.wrong;
function trackLearning53(p){learningPending53.add(p);p.then(()=>learningPending53.delete(p),()=>learningPending53.delete(p));return p;}
function questionRoute53(bankId,id){return 'question:'+encodeURIComponent(bankId)+'/'+encodeURIComponent(id);}
function parseQuestionRoute53(route){
 const [source,id,...extra]=route.slice(9).split('/');
 if(!source||!id||extra.length)return [];
 try{return [decodeURIComponent(source),decodeURIComponent(id)];}catch{return [];}
}
function learningDate53(value){return value?new Date(value).toLocaleString(ctx.state?.uiLang==='en'?'en':'zh-CN'):'—';}
async function protectedIdentities53(){const draft=await storage.get('quiz:draft:active');return new Set((draft?.questions||[]).map(q=>identity53(q.learningBankId||draft.bankId,q.learningQuestionId||q.id)));}
async function isQuestionProtected53(bankId,id){const memory=protectedQuestionIds53();if(memory.has('*')||memory.has(identity53(bankId,id)))return true;return (await protectedIdentities53()).has(identity53(bankId,id));}
function protectedNow53(bankId,id){const key=identity53(bankId,id),memory=protectedQuestionIds53();return memory.has('*')||memory.has(key)||learn53.protected.has(key);}
async function learningRecords53(){const [marks,folders,history]=await Promise.all([storage.getPrefix('quiz:mark:'),storage.getPrefix('learning:folder:'),storage.getPrefix('quiz:record:')]);learn53.marks=Object.values(marks);learn53.folders=Object.values(folders);learn53.history=Object.values(history).sort((a,b)=>b.submittedAt.localeCompare(a.submittedAt));return learn53;}
async function refreshLearningOverview53(){await learningRecords53();const value=quizHomeSummary53(learn53.history,learn53.marks);await storage.set('settings:learning-overview53',value);return value;}
function bankName61(bank){
 const names={
  'english-grammar':['英语语法','English Grammar'],'english-vocabulary':['英语词汇','English Vocabulary'],
  'chinese-ancient-culture':['中国古代文化常识','Ancient Chinese Culture'],'chinese-usage':['汉语易错知识','Chinese Usage']
 };
 return names[bank.id]?tr(...names[bank.id]):bank.name;
}
function subjectName61(id){
 const labels={english:['英语','English'],chinese:['语文','Chinese'],math:['数学','Mathematics'],custom:['其他','Other']};
 return listPracticeSubjects().find(s=>s.id===id&&(!labels[id]||s.name!==labels[id][0]))?.name || (labels[id]?tr(...labels[id]):tr('未知科目','Unknown subject'));
}
function sourceSummaries53(){
 const imported=listImportedQuizPackSummaries();
 const official=listPracticeBankSummaries().filter(item=>item.origin==='official').map(item=>({
  ...item,targetBankId:item.bank.id,
  questionCount:item.questionCount-imported.reduce((count,pack)=>count+(pack.targetBankId===item.bank.id?pack.questionCount:0),0)
 }));
 return [...official,...imported];
}
function sourceName53(id){
 const source=sourceSummaries53().find(item=>item.bank.id===id);
 return source?bankName61(source.bank):tr('已移除的题包','Removed pack');
}
function sourceSubject53(id){const source=sourceSummaries53().find(b=>b.bank.id===id);return listPracticeBankSummaries().find(b=>b.bank.id===(source?.targetBankId||id))?.bank.subject||source?.bank.subject||'custom';}
function subjectOptions531(value,all=true){return (all?'<option value="">'+tr('全部科目','All subjects')+'</option>':'')+listPracticeSubjects().map(s=>'<option value="'+esc(s.id)+'" '+(s.id===value?'selected':'')+'>'+esc(subjectName61(s.id))+'</option>').join('');}
function practiceOptions531(value,all=false){return (all?'<option value="">'+tr('全部题库','All banks')+'</option>':'')+listPracticeBankSummaries().map(b=>'<option value="'+esc(b.bank.id)+'" '+(b.bank.id===value?'selected':'')+'>'+esc(bankName61(b.bank))+' · '+questionCount61(b.questionCount)+'</option>').join('');}
async function safeQuestion53(bankId,id){try{return (await readQuestion(bankId,id)).question;}catch{return null;}}
function filteredIdentities53(){const s=learn53,folder=s.folders.find(f=>f.id===s.folder),marks=new Map(s.marks.map(m=>[identity53(m.bankId,m.questionId),m]));
 const entries=folder?folder.questions.map(q=>({...q,mark:marks.get(identity53(q.bankId,q.questionId))||{...q,wrong:false,favorite:false}})):s.marks.filter(m=>s.scope==='all'||(s.scope==='mastered'?m.mastered:s.scope==='favorites'?m.favorite:s.scope==='due'?reviewDue60(m):pendingMark53(m))).map(m=>({bankId:m.bankId,questionId:m.questionId,mark:m}));
 const sources=listPracticeBankSummaries().find(b=>b.bank.id===s.source)?.sourceBankIds||[];return entries.filter(q=>(!s.source||sources.includes(q.bankId))&&(!s.pack||q.bankId===s.pack)&&(!s.subject||sourceSubject53(q.bankId)===s.subject));
}
function resolvePracticeBankView61(route){
 const parsed=parsePracticeRoute61(route);
 if(!parsed)return null;
 const banks=listPracticeBankSummaries(),subjects=listPracticeSubjects();
 if(parsed.kind==='subject')return {...parsed,available:subjects.some(subject=>subject.id===parsed.id)};
 if(parsed.kind==='bank')return {...parsed,bank:banks.find(item=>item.bank.id===parsed.id)};
 if(parsed.kind==='pack'){
  const pack=sourceSummaries53().find(item=>item.bank.id===parsed.id);
  const bank=banks.find(item=>item.bank.id===pack?.targetBankId);
  return {...parsed,pack,bank,moved:!!bank&&bank.bank.id!==parsed.bankId};
 }
 return parsed;
}
function questionCount61(count){return count+tr(' 题',count===1?' question':' questions');}
function namedCrumb61(route,name){return {route,zh:name,en:name};}
function bankCrumbs61(bank){
 if(!bank)return [];
 const {id,subject}=bank.bank;
 return [namedCrumb61(practiceBankRoute61('subject',subject),subjectName61(subject)),namedCrumb61(practiceBankRoute61('bank',id),bankName61(bank.bank))];
}
function practicePath53(route){
 const library={route:'question-bank',zh:'题库管理',en:'Question banks'};
 const history={route:'quiz-history',zh:'答题记录',en:'Answer history'};
 const view=resolvePracticeBankView61(route);
 if(view?.kind==='history')return [history];
 if(view?.kind==='attempt')return [history,namedCrumb61(route,quizHistoryTitle61(view.id)||tr('答题详情','Attempt details'))];
 if(view?.kind==='library')return [library];
 if(view?.kind==='subject')return [library,namedCrumb61(route,subjectName61(view.id))];
 if(view?.kind==='bank')return view.bank?[library,...bankCrumbs61(view.bank)]:[library,{route,zh:'题库不可用',en:'Bank unavailable'}];
 if(view?.kind==='pack'){
  const label=view.pack?sourceName53(view.pack.bank.id):tr('题包不可用','Pack unavailable');
  return [library,...bankCrumbs61(view.bank),namedCrumb61(route,label)];
 }
 if(route.startsWith('question:')){
  const [source,id]=parseQuestionRoute53(route);
  const pack=sourceSummaries53().find(item=>item.bank.id===source);
  const bank=listPracticeBankSummaries().find(item=>item.bank.id===pack?.targetBankId);
  const question=learn53.detail?.bankId===source&&learn53.detail?.questionId===id?learn53.detail.question:null;
  const label=question&&!protectedNow53(source,id)?question.question:tr('题目详情','Question details');
  return [library,...bankCrumbs61(bank),...(pack&&bank&&source!==bank.bank.id?[namedCrumb61(practiceBankRoute61('pack',bank.bank.id,source),sourceName53(source))]:[]),namedCrumb61(route,label)];
 }
 return [];
}
function bankFiltersFor61(route){
 if(!bankViewFilters61.has(route)){
  if(bankViewFilters61.size>=60)bankViewFilters61.delete(bankViewFilters61.keys().next().value);
  bankViewFilters61.set(route,{offset:0,query:'',category:''});
 }
 return bankViewFilters61.get(route);
}
async function prepareBankView61(route){
 const view=resolvePracticeBankView61(route);
 learn53.source=view?.bank?.bank.id||'';
 learn53.rows=[];learn53.total=0;learn53.nextOffset=null;
 if(!view?.bank||view.moved)return;
 const filter=bankFiltersFor61(route);
 const options={offset:filter.offset,limit:30,keyword:filter.query,category:filter.category,
  sourceBankId:view.kind==='pack'?view.id:''};
 let result=await queryPracticeQuestions(learn53.source,options);
 if(filter.offset>=result.total&&filter.offset){
  filter.offset=result.total?Math.floor((result.total-1)/30)*30:0;
  result=await queryPracticeQuestions(learn53.source,{...options,offset:filter.offset});
 }
 Object.assign(learn53,{rows:result.items,total:result.total,nextOffset:result.nextOffset,offset:filter.offset});
}
async function prepareLearning53(route){
 await flushLearning53();
 if(learn53.route!==route){
  if(learn53.route==='learning-review'){learn53.reviewOffset=learn53.offset;learn53.reviewPack=learn53.pack;}
  if(learn53.route==='quiz-history')learn53.historyOffset=learn53.offset;
  learn53.offset=0;
  if(route==='learning-review'){
   learn53.source=learn53.reviewSource||'';learn53.pack=learn53.reviewPack||'';learn53.offset=learn53.reviewOffset||0;
  }
  if(route==='quiz-history')learn53.offset=learn53.historyOffset||0;
 }
 learn53.route=route;
 await initializeResources({metadataOnly:true});
 learn53.protected=await protectedIdentities53();
 if(route==='learning-review'){const banks=listPracticeBankSummaries();if(learn53.source&&!banks.some(b=>b.bank.id===learn53.source)){learn53.source=learn53.reviewSource='';learn53.pack='';}if(learn53.pack&&(!learn53.source||!banks.find(b=>b.bank.id===learn53.source)?.sourceBankIds.includes(learn53.pack)))learn53.pack='';await learningRecords53();const entries=filteredIdentities53();learn53.total=entries.length;learn53.rows=await Promise.all(entries.slice(learn53.offset,learn53.offset+30).map(async row=>({...row,question:await safeQuestion53(row.bankId,row.questionId)})));learn53.nextOffset=learn53.offset+30<entries.length?learn53.offset+30:null;}
 else if(route==='quiz-history'||route==='learning-stats'||route==='practice-dashboard'){await learningRecords53();learn53.stats=calculateLearningStats53(learn53.history,learn53.marks,learn53.days);}
 else if(route.startsWith('quiz-history:')){updateExternalProtected53(learn53.protected);await prepareQuizHistory61(parsePracticeRoute61(route)?.id);}
 else if(route.startsWith('question:')){
  const [bank,id]=parseQuestionRoute53(route);
  learn53.detail=bank&&id?{bankId:bank,questionId:id,...await readQuestion(bank,id).catch(()=>({question:null,revision:null}))}:null;
  learn53.noteData=bank&&id&&!protectedNow53(bank,id)?await getQuestionLearning(bank,id).catch(()=>null):null;
  await learningRecords53();
 }
 else if(route==='question-bank'||route.startsWith('question-bank:'))await prepareBankView61(route);
 return learn53;
}
async function rerenderLearning53(){await prepareLearning53(ctx.state.route);render();}
function headingLearning53(title,copy=''){return '<header class="page-head"><div><h1>'+esc(title)+'</h1>'+(copy?'<p>'+esc(copy)+'</p>':'')+'</div></header>';}
function folderOptions53(value){return '<option value="">'+tr('全部收藏夹','All collections')+'</option>'+learn53.folders.map(f=>'<option value="'+esc(f.id)+'" '+(f.id===value?'selected':'')+'>'+esc(f.name)+'</option>').join('');}
function pagerLearning53(){
 const page=Math.floor(learn53.offset/30)+1,total=learn53.total||0;
 return '<div class="actions"><button data-learning-prev53 '+(learn53.offset?'':'disabled')+'>'+tr('上一页','Previous page')+
  '</button><span>'+tr('第 '+page+' 页 · 共 '+total+' 题','Page '+page+' · '+questionCount61(total))+
  '</span><button data-learning-next53 '+(learn53.nextOffset!==null?'':'disabled')+'>'+tr('下一页','Next page')+'</button></div>';
}
function reviewPage53(){
 const s=learn53;
 const scopes=[['wrong','待掌握','To review'],['due','今日到期','Due today'],['mastered','已掌握','Mastered'],
  ['favorites','星标收藏','Starred'],['all','全部学习标记','All marks']];
 const scopeOptions=scopes.map(([id,zh,en])=>'<option value="'+id+'" '+(s.scope===id?'selected':'')+'>'+tr(zh,en)+'</option>').join('');
 const packOptions=s.source?'<label>'+tr('题包','Pack')+'<select id="reviewPack53"><option value="">'+tr('整个题库','Entire bank')+
  '</option>'+sourceSummaries53().filter(p=>p.targetBankId===s.source).map(p=>'<option value="'+esc(p.bank.id)+'" '+(s.pack===p.bank.id?'selected':'')+'>'+esc(p.bank.name)+'</option>').join('')+'</select></label>':'';
 return headingLearning53(tr('错题与收藏','Mistakes and saved questions'))+
  '<section class="practice-library61 qc-scope"><div class="learning-filters53">'+
  '<label>'+tr('范围','Scope')+'<select id="reviewScope53">'+scopeOptions+'</select></label>'+
  '<label>'+tr('题库','Bank')+'<select id="reviewSource53">'+practiceOptions531(s.source,true)+'</select></label>'+packOptions+
  '<label>'+tr('科目','Subject')+'<select id="reviewSubject53">'+subjectOptions531(s.subject)+'</select></label>'+
  '<label>'+tr('收藏夹','Collection')+'<select id="reviewFolder53">'+folderOptions53(s.folder)+'</select></label></div>'+
  '<div class="actions"><label>'+tr('每组题数','Group size')+'<input id="reviewSize53" type="number" min="1" max="200" value="10"></label>'+
  '<button type="button" class="qc-button qc-button--primary" data-review-start53>'+tr('开始复习','Start review')+'</button></div>'+
  '<div data-practice-review61></div>'+pagerLearning53()+'</section>';
}
function bindReviewList61(){
 const host=$('[data-practice-review61]');if(!host)return;
 const folder=learn53.folders.find(item=>item.id===learn53.folder);
 const toolbar=[bankAction61(tr('新建收藏夹','New collection'),()=>textDialog53(tr('新建收藏夹','New collection'),'',name=>saveFolder53(name)),{icon:'plus'})];
 if(folder)toolbar.push(bankContext61([
  {label:tr('重命名收藏夹','Rename collection'),onSelect:()=>textDialog53(tr('重命名收藏夹','Rename collection'),folder.name,name=>saveFolder53(name,folder.id))},
  {label:tr('删除收藏夹','Delete collection'),danger:true,onSelect:()=>removeReviewFolder61(folder.id)}
 ]));
 const rows=learn53.rows.map(item=>{
  const {bankId,questionId,mark}=item,wrapper=document.createElement('div');
  wrapper.className='practice-row-menu61';
  wrapper.append(bankLink61(questionRoute53(bankId,questionId),item.question?.question||tr('题目已移除','Question removed'),{
   icon:'content',note:sourceName53(bankId),status:mark.lastWrongAt?learningDate53(mark.lastWrongAt):''
  }),bankContext61([
   {label:mark.mastered?tr('重新列为待复习','Mark for review'):tr('标记已掌握','Mark as mastered'),
    onSelect:async()=>{await setMastery53(bankId,questionId,!mark.mastered);await rerenderLearning53();}},
   {label:tr('整理收藏夹','Organize collections'),onSelect:()=>folderPicker53(bankId,questionId)}
  ]));
  return wrapper;
 });
 host.append(usableGroup61(folder?.name||tr('题目','Questions'),toolbar,rows));
}
async function removeReviewFolder61(id){
 if(!await confirmAction(tr('删除收藏夹？','Delete this collection?'),
  tr('只删除分组，保留题目、错题和笔记。','Questions, mistakes and notes will be kept.'),tr('删除','Delete')))return;
 await storage.remove('learning:folder:'+id);learn53.folder='';await rerenderLearning53();
}
function questionDetailPage53(){
 const d=learn53.detail;
 const title=tr('题目详情','Question details');
 if(!d)return headingLearning53(title)+'<p>'+tr('此题目不可用。','This question is unavailable.')+'</p>';
 const q=d.question;
 if(protectedNow53(d.bankId,d.questionId))return headingLearning53(title)+'<section class="panel"><h2>'+
  tr('先完成正在进行的练习','Finish your current practice first')+'</h2><p>'+
  tr('交卷后可以查看此题的解析、历史和个人笔记。','Submit your active group to view this question’s explanations, history and notes.')+
  '</p><button data-go3="quiz">'+tr('继续练习','Resume practice')+'</button></section>';
 const choices=q?.options||[{id:true,text:tr('正确','True')},{id:false,text:tr('错误','False')}];
 const favorite=learn53.noteData?.mark.favorite;
 return headingLearning53(title)+'<section class="panel question-detail53"><h2>'+esc(q?.question||tr('题目已删除或来源题包已移除','This question or its pack was removed'))+'</h2>'+
  (q?'<div class="question-options53">'+choices.map(item=>'<p><b>'+esc(String(item.id))+'</b> '+esc(item.text)+'</p>').join('')+'</div>'+
   '<p><strong>'+tr('正确答案：','Correct answer: ')+'</strong>'+esc(String(q.answer))+'</p><h3>'+tr('标准解析','Explanation')+'</h3>'+
   '<p class="preserve-lines53">'+esc(q.explanation||tr('暂无解析','No explanation available'))+'</p>'+
   (q.source?'<p>'+tr('来源：','Source: ')+esc(q.source)+'</p>':'')+
   (q.category||q.tags?.length?'<p>'+tr('分类：','Category: ')+esc([q.category,...(q.tags||[])].filter(Boolean).join(' · '))+'</p>':'')+
   wrongEditor60(d):'<p>'+tr('历史与个人笔记继续保留。','Answer history and personal notes remain available.')+'</p>')+
  '<div class="actions qc-scope"><button type="button" data-detail-favorite53 aria-pressed="'+!!favorite+'">'+
   (favorite?tr('取消星标','Remove star'):tr('星标收藏','Save question'))+'</button><div data-question-menu61></div></div></section>'+
  '<section class="panel question-note53" data-note53-bank="'+esc(d.bankId)+'" data-note53-question="'+esc(d.questionId)+'"><h2>'+
  tr('我的笔记','My notes')+'</h2></section>';
}
function bindQuestionActions61(){
 const host=$('[data-question-menu61]'),detail=learn53.detail;
 if(!host||!detail)return;
 const {bankId,questionId,question}=detail;
 const items=[{label:tr('整理到收藏夹','Add to collections'),onSelect:()=>folderPicker53(bankId,questionId)}];
 if(question)items.push(
  {label:tr('编辑题目','Edit question'),onSelect:()=>questionEditor53(questionId,bankId)},
  {label:tr('删除题目','Delete question'),danger:true,onSelect:()=>removeQuestion61(bankId,questionId)}
 );
 host.append(bankContext61(items));
}
async function removeQuestion61(bankId,id){
 if(await isQuestionProtected53(bankId,id))throw new Error(tr('先完成正在进行的练习。','Finish your active practice group first.'));
 const row=await readQuestion(bankId,id);
 if(!await confirmAction(tr('删除这道题？','Delete this question?'),
  tr('新练习不再使用此题，历史、错题、收藏和个人笔记保留。','New groups won’t use this question. History, mistakes, saves and personal notes are kept.'),
  tr('删除题目','Delete question')))return;
 if(await isQuestionProtected53(bankId,id))throw new Error(tr('先完成正在进行的练习。','Finish your active practice group first.'));
 await deleteQuestion(bankId,id,{expectedRevision:row.revision});
 const parent=practicePath53(ctx.state.route).slice(-2,-1)[0];
 await go3(parent?.route||'question-bank');
}
function wrongEditor60(detail){
 const mark=learn53.noteData?.mark||{},attempts=reviewHistory60(learn53.history,detail.bankId,detail.questionId);
 const errors=attempts.filter(row=>!row.correct);
 if(!errors.length && !mark.lastWrongAt && !mark.wrong)return '';
 learn53.wrongRevision=learn53.noteData?.markRevision||0;
 const reasons=['知识点不熟悉','审题错误','理解偏差','推理错误','计算错误','时间不足','其他'];
 const notes=Array.isArray(mark.corrections)?mark.corrections:[];
 return '<section><h3>错题订正</h3><p>错误 '+Math.max(errors.length,mark.errorCount||Number(!!mark.wrong))+' 次 · 首错 '+learningDate53(errors[0]?.at||mark.firstWrongAt||mark.lastWrongAt)+' · 最近练习 '+learningDate53(attempts.at(-1)?.at||mark.lastPracticedAt||mark.lastWrongAt)+'</p><p>复习状态 · '+(mark.mastered?'已掌握':reviewDue60(mark)?'已到期':'下次 '+esc(learningDay60(mark.nextReviewAt)))+'</p>'+
 '<form id="wrongEditor60"><label class="field"><span>错误原因（可自定义）</span><input name="reason" maxlength="100" list="wrongReasons60" value="'+esc(mark.errorReason||'')+'"></label><datalist id="wrongReasons60">'+reasons.map(v=>'<option value="'+v+'">').join('')+'</datalist>'+
 '<label class="field"><span>追加订正记录</span><textarea name="correction" maxlength="4000" rows="2"></textarea></label><div class="actions"><button type="submit">保存订正</button><button type="button" data-wrong-defer60>暂缓至明天</button></div></form>'+
 '<details><summary>订正与复习记录</summary>'+notes.map(note=>'<p>'+esc(learningDate53(note.at))+' · '+esc(note.text)+'</p>').join('')+attempts.map(row=>'<p>'+esc(learningDate53(row.at))+' · '+(row.correct?'答对':row.answered?'答错':'未作答')+'</p>').join('')+'</details><p class="hint">答错即进入复习。后续答对按 1、3、7、14 天安排，答错重新开始。</p></section>';
}
async function saveWrongDetails60(defer){
 const form=$('#wrongEditor60'),d=learn53.detail,key=quizMarkKey(d.bankId,d.questionId);
 if(await isQuestionProtected53(d.bankId,d.questionId))throw Error('请先提交当前练习。');
 const old=await storage.get(key)||{bankId:d.bankId,questionId:d.questionId,wrong:true,favorite:false},expected=learn53.wrongRevision;
 const fields=new FormData(form),text=String(fields.get('correction')||'').trim(),next={...old,errorReason:String(fields.get('reason')||'').trim()};
 if(text)next.corrections=[...(old.corrections||[]),{id:uid(),at:new Date().toISOString(),text}];
 if(defer){const date=new Date();date.setDate(date.getDate()+1);Object.assign(next,{nextReviewAt:date.toISOString(),mastered:false,reviewPending:true});}
 await storage.set(key,next,{expected:{[key]:expected}});
 await refreshQuizMarks53();await refreshLearningOverview53();await rerenderLearning53();toast('订正已保存。');
}
function bankPage53(route){
 const view=resolvePracticeBankView61(route);
 const file='<input id="bankJSON53" type="file" accept=".json,application/json" hidden>';
 if(!view||view.kind==='library'||view.kind==='subject'){
  const filters=bankFiltersFor61(route);
  const title=view?.kind==='subject'?subjectName61(view.id):tr('题库管理','Question banks');
  return headingLearning53(title)+'<section class="practice-library61 qc-scope"><form id="bankLibraryForm61" class="learning-filters53"><label>'+
   tr('搜索题库','Find a bank')+'<input id="bankLibrarySearch53" type="search" value="'+esc(filters.query)+'" maxlength="200"></label>'+
   '<button class="qc-button" type="submit">'+tr('搜索','Search')+'</button></form>'+
   '<div data-bank-groups61></div><div data-bank-guide61></div>'+file+'</section>';
 }
 const title=view.kind==='pack'?(view.pack&&sourceName53(view.pack.bank.id)):(view.bank&&bankName61(view.bank.bank));
 const blank='<section class="practice-library61 qc-scope"><div data-bank-groups61></div></section>';
 if(!view.bank||(view.kind==='pack'&&!view.pack)||view.moved)return headingLearning53(title||tr('题库不可用','Bank unavailable'))+blank;
 const filters=bankFiltersFor61(route);
 return headingLearning53(title)+'<section class="practice-library61 qc-scope" aria-label="'+tr('管理题目','Manage questions')+'">'+
  '<div data-bank-groups61></div><form id="bankQuestionForm61" class="learning-filters53">'+
  '<label>'+tr('搜索题干、选项或解析','Search questions, choices or explanations')+'<input id="bankSearch53" type="search" value="'+esc(filters.query)+'" maxlength="200"></label>'+
  '<label>'+tr('题目分类','Question category')+'<input id="questionCategory53" value="'+esc(filters.category)+'" maxlength="200"></label>'+
  '<button class="qc-button" type="submit" data-bank-search53>'+tr('查询','Apply filters')+'</button></form>'+
  '<div data-question-groups61></div>'+pagerLearning53()+file+'</section>';
}
function bankLink61(route,title,options={}){
 const {note,icon='folder',status}=options;
 return qcRow({title,note,icon,status,href:'#route='+encodeURIComponent(route),onNavigate:()=>go3(route)});
}
function bankAction61(label,onClick,options={}){
 const run=onClick?()=>Promise.resolve().then(onClick).catch(error=>toast(error.message)):undefined;
 return qcButton({label,onClick:run,...options});
}
function bankContext61(items,label=tr('更多操作','More actions')){
 const menu=qcMenu({label,items:items.map(item=>({...item,onSelect:()=>Promise.resolve().then(item.onSelect).catch(error=>toast(error.message))}))});
 bankMenu61.push(menu);
 return menu.element;
}
function usableGroup61(title,actions,rows){
 if(rows.length)return qcGroup({title,actions,rows});
 return qcGroup({title,actions,rows:[qcEmpty({title:tr('暂无匹配项目','No matching items'),message:tr('清除筛选条件或添加内容。','Clear the filters or add content.')})]});
}
function bankMainActions61(subject){
 return [
  bankAction61(tr('新建题库','New bank'),()=>newPracticeBankDialog531(subject),{icon:'plus'}),
  bankAction61(tr('导入题目','Import questions'),()=>$('#bankJSON53')?.click(),{variant:'primary',icon:'up'})
 ];
}
function bankManagement61(view){
 const {bank,pack}=view;
 if(!bank)return [];
 const items=[];
 if(view.kind==='pack'&&pack.origin==='custom'){
  items.push({label:tr('移动题包','Move pack'),onSelect:()=>movePackDialog61(pack)});
  items.push({label:tr('删除题包','Delete pack'),danger:true,onSelect:()=>deletePack61(pack)});
 }
 if(view.kind==='bank'){
  items.push({label:tr('导出题库 JSON','Export bank JSON'),onSelect:()=>exportBank61(bank)});
  if(bank.origin==='custom'){
   items.push({label:tr('重命名题库','Rename bank'),onSelect:()=>textDialog53(tr('重命名题库','Rename bank'),bank.bank.name,name=>renamePracticeBank53(bank.bank.id,name))});
   items.push({label:tr('删除题库','Delete bank'),danger:true,onSelect:()=>deleteBank61(bank)});
  }
 }
 return items.length?[bankContext61(items)]:[];
}
function bindBankView61(){
 const host=$('[data-bank-groups61]');
 if(!host)return;
 const route=ctx.state.route,view=resolvePracticeBankView61(route),banks=listPracticeBankSummaries();
 const rootLabel=tr('题库管理','Question banks');
 if(view.kind==='library'||view.kind==='subject'){
  const {query}=bankFiltersFor61(route),subject=view.kind==='subject'?view.id:'';
  const rows=query||subject?banks.filter(item=>(!subject||item.bank.subject===subject)&&
   [bankName61(item.bank),subjectName61(item.bank.subject)].some(value=>value.toLocaleLowerCase().includes(query.toLocaleLowerCase())))
   .map(item=>bankLink61(practiceBankRoute61('bank',item.bank.id),bankName61(item.bank),{
    icon:'learning',note:subjectName61(item.bank.subject),status:questionCount61(item.questionCount)
   })):
   listPracticeSubjects().map(item=>bankLink61(practiceBankRoute61('subject',item.id),subjectName61(item.id),{
    status:banks.filter(bank=>bank.bank.subject===item.id).length+tr(' 个题库',' banks')
   }));
  if(subject&&!view.available)rows.unshift(bankLink61('question-bank',rootLabel));
  host.append(usableGroup61(subject||query?tr('题库','Banks'):tr('科目','Subjects'),bankMainActions61(view.available?subject:''),rows));
  const form=$('#bankLibraryForm61');form.onsubmit=event=>{event.preventDefault();bankFiltersFor61(route).query=$('#bankLibrarySearch53').value.trim();render();};
  bindBankGuide61();
  return;
 }
 if(!view.bank||(view.kind==='pack'&&!view.pack)){
  host.append(qcEmpty({title:tr('题库或题包已移除','This bank or pack is unavailable'),message:tr('从题库管理打开仍可用的题库。','Return to the library to open an available bank.'),action:bankLink61('question-bank',rootLabel)}));
  return;
 }
 const {bank,pack}=view,bankId=bank.bank.id;
 if(view.moved){
  host.append(qcEmpty({title:tr('题包已移动','Pack moved'),message:bankName61(bank.bank),
   action:bankLink61(practiceBankRoute61('pack',bankId,pack.bank.id),tr('打开移动后的题包','Open the moved pack'))}));
  return;
 }
 const actions=[...bankMainActions61(bank.bank.subject).slice(1),...bankManagement61(view)];
 if(view.kind==='bank'){
  const packs=sourceSummaries53().filter(item=>item.targetBankId===bankId);
  const rows=packs.map(item=>bankLink61(practiceBankRoute61('pack',bankId,item.bank.id),
   item.bank.id===bankId?tr('内置题目','Built-in questions'):item.bank.name,{status:questionCount61(item.questionCount)}));
  host.append(usableGroup61(tr('题包','Question packs'),actions,rows));
 }else{
  const info=qcRow({title:sourceName53(pack.bank.id),note:tr('所属题库','Destination bank')+' · '+bankName61(bank.bank),
   icon:'folder',status:questionCount61(pack.questionCount)});
  host.append(qcGroup({title:tr('题包信息','Pack information'),actions,rows:[info]}));
 }
 const questionHost=$('[data-question-groups61]');
 const rows=learn53.rows.map(item=>{
  const route=questionRoute53(item.sourceBankId,item.id);
  const note=[item.category,view.kind==='bank'?sourceName53(item.sourceBankId):''].filter(Boolean).join(' · ');
  return bankLink61(route,item.question,{note,icon:'content',status:item.type==='true-false'?tr('判断','True or false'):tr('单选','Multiple choice')});
 });
 const add=bankAction61(tr('新增题目','New question'),()=>questionEditor53(null,view.kind==='pack'&&pack.origin==='custom'?pack.bank.id:null),{icon:'plus'});
 add.dataset.questionNew53='';
 questionHost.append(usableGroup61(view.kind==='bank'?tr('全部题目','All questions'):tr('题包题目','Pack questions'),[add],rows));
 const form=$('#bankQuestionForm61');
 form.onsubmit=event=>{
  event.preventDefault();
  Object.assign(bankFiltersFor61(route),{query:$('#bankSearch53').value,category:$('#questionCategory53').value.trim(),offset:0});
  rerenderLearning53().catch(error=>toast(error.message));
 };
}
function bindBankGuide61(){
 const host=$('[data-bank-guide61]');if(!host)return;
 const actions=document.createElement('div');actions.className='actions';
 async function sample(kind){
  await loadRouteData('settings');
  const file=RESOURCE_EXAMPLES.samples[kind];
  download(JSON.stringify(file.data,null,2)+'\n','application/json;charset=utf-8',file.filename);
 }
 actions.append(
  bankAction61(tr('题库 JSON 样例','Quiz JSON sample'),()=>sample('quiz')),
  bankAction61(tr('通用题包样例','General pack sample'),()=>sample('independentQuiz')),
  bankAction61(tr('AI 出题完整指令','AI generation instructions'),downloadQuizInstructions531),
  bankAction61(tr('复制 AI 说明','Copy AI brief'),copyQuizBrief531)
 );
 const body=document.createElement('div'),p=document.createElement('p');
 p.textContent=tr('导入 UTF-8 JSON 题包或单题补丁。修订已有题包时保留原题包 ID 和题目 ID，已有学习记录才能继续对应。文件不超过 12 MB。',
  'Import a UTF-8 JSON pack or patch up to 12 MB. Keep the original pack and question IDs when revising questions so learning records still match.');
 body.append(p,actions);host.append(qcDisclosure({title:tr('题库格式与样例','Formats and examples'),icon:'about',content:body}));
}
function calculateLearningStats53(history,marks,days=7,now=new Date()){
 const since=days?new Date(now.getFullYear(),now.getMonth(),now.getDate()-days+1).getTime():-Infinity,records=history.filter(r=>Date.parse(r.submittedAt)>=since),identities=new Set(),bySource=new Map(),byCategory=new Map(),byBank=new Map(),bySection=new Map();let attempts=0,correct=0;
 const banks=listPracticeBankSummaries(),sourceTargets=new Map(banks.flatMap(b=>b.sourceBankIds.map(id=>[id,b])));
 for(const r of records){const answered=quizAttemptCount60(r);attempts+=answered;correct+=r.correct;const section=bySection.get(r.section)||{attempts:0,correct:0};section.attempts+=answered;section.correct+=r.correct;bySection.set(r.section,section);
  for(let i=0;i<r.questions.length;i++){if(r.answers[i]===null)continue;const q=r.questions[i],id=q.learningBankId||r.bankId,qid=q.learningQuestionId||q.id;identities.add(identity53(id,qid));const bank=banks.find(b=>b.bank.id===r.bankId)||sourceTargets.get(id),bankId=bank?.bank.id||r.bankId;
   for(const [map,key]of [[bySource,id],[byBank,bankId],[byCategory,q.category||r.section||'未分类']]){const value=map.get(key)||{attempts:0,correct:0,...(map===byBank?{name:bank?.bank.name||r.bankTitle||'已移除题库'}:{})};value.attempts++;if(q.answer===r.answers[i])value.correct++;map.set(key,value);}
  }
 }
 const timed=records.filter(r=>r.timing);return {groups:records.length,attempts,distinct:identities.size,correct,accuracy:attempts?correct/attempts:null,pendingWrong:marks.filter(pendingMark53).length,favorites:marks.filter(m=>m.favorite).length,elapsedSeconds:timed.reduce((sum,r)=>sum+r.timing.elapsedSeconds,0),timedGroups:timed.length,recent:records.slice(0,7),bySource:[...bySource].map(([id,v])=>({id,...v})),byBank:[...byBank].map(([id,v])=>({id,...v})),bySection:[...bySection].map(([id,v])=>({id,...v})),byCategory:[...byCategory].map(([id,v])=>({id,...v}))};
}
function statsPage53(){
 const s=learn53.stats;
 if(!s)return '<p>'+tr('正在读取练习数据…','Loading practice statistics…')+'</p>';
 const sectionNames={
  grammar:tr('英语语法','English grammar'),vocabulary:tr('英语词汇','English vocabulary'),
  'ancient-culture':tr('中国古代文化常识','Ancient Chinese culture'),'chinese-usage':tr('汉语易错知识','Chinese usage'),
  custom:tr('自定义题库与专项复习','Custom banks and targeted practice')
 };
 const performance=rows=>rows.length?rows.map(row=>'<p>'+esc(row.name||row.id)+' · '+row.correct+'/'+row.attempts+' · '+
  (row.attempts?(100*row.correct/row.attempts).toFixed(1)+'%':'—')+'</p>').join(''):'<p>'+tr('没有已交卷记录。','No submitted groups.')+'</p>';
 const summary=[
  [tr('练习组数','Groups'),s.groups],[tr('作答题次','Answers'),s.attempts],[tr('不同题目','Unique questions'),s.distinct],
  [tr('总体正确率','Accuracy'),s.accuracy===null?'—':(s.accuracy*100).toFixed(1)+'%'],
  [tr('当前待复习','To review'),s.pendingWrong],[tr('星标收藏','Starred'),s.favorites],
  [tr('累计练习用时','Total time'),Math.floor(s.elapsedSeconds/60)+tr(' 分 ',' min ')+s.elapsedSeconds%60+tr(' 秒',' sec')],
  [tr('有计时记录的练习','Groups with timing'),s.timedGroups]
 ];
 return headingLearning53(tr('练习统计','Practice statistics'),tr('按实际交卷记录统计。待复习与收藏显示当前状态。','Statistics use submitted attempts. Review and saved counts show your current status.'))+
  '<div data-practice-stat-filter61 class="qc-scope"></div><section class="learning-stat-grid53">'+
  summary.map(([label,value])=>'<article class="panel"><span>'+label+'</span><strong>'+value+'</strong></article>').join('')+
  '</section><section class="panel"><h2>'+tr('题库表现','By bank')+'</h2>'+performance(s.byBank)+
  '<h2>'+tr('分板块表现','By section')+'</h2>'+performance(s.bySection.map(row=>({...row,name:sectionNames[row.id]||row.id})))+
  '<h2>'+tr('分类表现','By category')+'</h2>'+performance(s.byCategory)+'</section>'+
  '<div data-practice-recent61 class="qc-scope practice-library61"></div>'+trainingReportMarkup60();
}
let practiceStatsChoice61=null;
function bindPracticeStats61(){
 practiceStatsChoice61?.destroy();
 practiceStatsChoice61=null;
 const host=$('[data-practice-stat-filter61]'),recent=$('[data-practice-recent61]');
 if(!host)return;
 const options=[{value:'7',label:tr('最近 7 天','Last 7 days')},{value:'30',label:tr('最近 30 天','Last 30 days')},{value:'0',label:tr('全部时间','All time')}];
 practiceStatsChoice61=qcChoice({label:tr('统计范围','Statistics period'),options,value:String(learn53.days),onChange:value=>{
  learn53.days=Number(value);
  learn53.stats=calculateLearningStats53(learn53.history,learn53.marks,learn53.days);
  render();
  $('[data-stats-days53="'+value+'"]')?.focus({preventScroll:true});
 }});
 practiceStatsChoice61.element.querySelectorAll('button').forEach((button,index)=>{button.dataset.statsDays53=options[index].value;});
 host.append(practiceStatsChoice61.element);
 practiceStatsChoice61.refresh();
 recent.append(usableGroup61(tr('最近七组练习','Last seven groups'),[],learn53.stats.recent.map(attemptRow61)));
 bindTrainingReport60();
}
function historyPage53(){
 return headingLearning53(tr('答题记录','Answer history'))+
  '<section class="practice-library61 qc-scope"><div data-practice-history61></div>'+
  '<div class="actions"><button data-history-prev53 '+(!learn53.offset?'disabled':'')+'>'+tr('上一页','Previous page')+
  '</button><span>'+tr('共 ','Total: ')+learn53.history.length+tr(' 组',' groups')+'</span>'+
  '<button data-history-next53 '+(learn53.offset+30>=learn53.history.length?'disabled':'')+'>'+tr('下一页','Next page')+'</button></div></section>';
}
function attemptRow61(record){
 const ratio=record.correct+'/'+record.total+' · '+(100*record.correct/record.total).toFixed(1)+'%';
 const row=bankLink61(practiceHistoryRoute61(record.id),record.bankTitle,{icon:'content',note:learningDate53(record.submittedAt),status:ratio});
 row.dataset.practiceAttempt61=record.id;
 return row;
}
function bindHistoryList61(){
 const host=$('[data-practice-history61]');if(!host)return;
 host.append(usableGroup61(tr('已交卷练习','Submitted groups'),[],learn53.history.slice(learn53.offset,learn53.offset+30).map(attemptRow61)));
}
function learningPage53(route=ctx.state.route){
 if(route==='learning-review')return reviewPage53();
 if(route==='question-bank'||route.startsWith('question-bank:'))return bankPage53(route);
 if(route==='quiz-history')return historyPage53();
 if(route.startsWith('quiz-history:'))return quizHistoryDetail61();
 if(route==='learning-stats'||route==='practice-dashboard')return statsPage53();
 if(route.startsWith('question:'))return questionDetailPage53();
 return '';
}

async function setMastery53(bankId,id,mastered){const key=quizMarkKey(bankId,id),old=await storage.get(key)||{bankId,questionId:id,wrong:false,favorite:false},revision=storage.revision(key),next={...old,mastered,reviewPending:!mastered,nextReviewAt:mastered?null:new Date().toISOString(),reviewStep:0};await storage.setMany({[key]:next},[],{expected:{[key]:revision}});await refreshQuizMarks53();await refreshLearningOverview53();return next;}
async function favoriteQuestion53(bankId,id){const key=quizMarkKey(bankId,id),old=await storage.get(key)||{bankId,questionId:id,wrong:false,favorite:false},revision=storage.revision(key);await storage.setMany({[key]:{...old,favorite:!old.favorite}},[],{expected:{[key]:revision}});await refreshQuizMarks53();await refreshLearningOverview53();}
async function saveFolder53(name,id=null){if(typeof name!=='string'||!name.trim()||name.trim().length>200)throw new Error('收藏夹名称需为1–200字。');id=id||uid();const key='learning:folder:'+id,old=await storage.get(key),revision=storage.revision(key),value={schemaVersion:1,id,name:name.trim(),questions:old?.questions||[],updatedAt:new Date().toISOString()};await storage.setMany({[key]:value},[],{expected:{[key]:revision}});return value;}
async function setFolderQuestion53(folderId,bankId,id,selected){const key='learning:folder:'+folderId,folder=await storage.get(key);if(!folder)throw new Error('收藏夹已被删除。');const revision=storage.revision(key),questions=folder.questions.filter(q=>q.bankId!==bankId||q.questionId!==id);if(selected)questions.push({bankId,questionId:id});await storage.setMany({[key]:{...folder,questions,updatedAt:new Date().toISOString()}},[],{expected:{[key]:revision}});}
function learningDialog53(title,body){let dialog=$('#learningDialog53');if(!dialog){dialog=document.createElement('dialog');dialog.id='learningDialog53';document.body.append(dialog);}dialog.innerHTML='<div class="dialog-head3"><h2>'+esc(title)+'</h2><button data-learning-close53 aria-label="关闭">×</button></div>'+body;dialog.querySelector('[data-learning-close53]').onclick=()=>dialog.close();if(!dialog.open)showQichengDialog(dialog);return dialog;}
function textDialog53(title,value,callback){const dialog=learningDialog53(title,'<form id="learningNameForm53"><label class="field"><span>名称</span><input name="name" maxlength="200" required value="'+esc(value)+'"></label><button class="primary">保存</button></form>');dialog.querySelector('form').onsubmit=async e=>{e.preventDefault();try{await callback(new FormData(e.target).get('name'));dialog.close();await rerenderLearning53();}catch(error){toast(error.message);}};}
async function folderPicker53(bankId,id){await learningRecords53();const dialog=learningDialog53('收藏夹','<p>同一道题可以放入多个收藏夹，不更改错题或掌握状态。</p>'+learn53.folders.map(f=>'<label class="check"><input type="checkbox" data-folder-check53="'+esc(f.id)+'" '+(f.questions.some(q=>q.bankId===bankId&&q.questionId===id)?'checked':'')+'>'+esc(f.name)+'</label>').join('')+'<button data-folder-picker-done53>完成</button>'+(learn53.folders.length?'':'<p>请先在错题与收藏页面新建收藏夹。</p>'));dialog.querySelectorAll('[data-folder-check53]').forEach(input=>input.onchange=async()=>{input.disabled=true;try{await setFolderQuestion53(input.dataset.folderCheck53,bankId,id,input.checked);}catch(error){input.checked=!input.checked;toast(error.message);}finally{input.disabled=false;}});dialog.querySelector('[data-folder-picker-done53]').onclick=()=>dialog.close();}
async function renamePracticeBank53(id,name){const value=String(name).trim();if(!value||value.length>200)throw new Error('题库名称需为1–200字。');const key='settings:quiz-library',library=await storage.get(key),revision=storage.revision(key),bank=library.banks.find(b=>b.id===id);if(!bank)throw new Error('只能重命名自定义学习题库。');bank.name=value;await storage.setMany({[key]:library},[],{expected:{[key]:revision}});await initializeResources({force:true,metadataOnly:true});}
async function questionEditor53(id=null,sourceBankId=null){
 const active=learn53;
 const bankId=sourceBankId||(active.route.startsWith('question:')?active.detail.bankId:active.source);
 if(id&&await isQuestionProtected53(bankId,id))throw new Error(tr('请先提交正在作答的题组。','Submit the active practice group first.'));
 const detail=id?await readQuestion(bankId,id):null;
 const q=detail?.question||{type:'single-choice',question:'',options:[{id:'A',text:''},{id:'B',text:''}],answer:'A',explanation:'',source:'',category:'',tags:[]};
 const field=(label,control)=>'<label class="field"><span>'+label+'</span>'+control+'</label>';
 const area=(name,value,rows,required=false)=>'<textarea name="'+name+'" rows="'+rows+'" '+(required?'required':'')+'>'+esc(value)+'</textarea>';
 const input=(name,value,options='')=>'<input name="'+name+'" value="'+esc(value)+'" '+options+'>';
 const choices=(options,value)=>options.map(([id,label])=>'<option value="'+id+'" '+(value===id?'selected':'')+'>'+label+'</option>').join('');
 const target=!id&&!sourceBankId?field(tr('添加到题库','Destination bank'),'<select name="target">'+practiceOptions531(active.source)+'</select>'):'';
 const difficulties=[['',tr('未设置','Unspecified')],['easy',tr('基础','Easy')],['medium',tr('中等','Medium')],['hard',tr('挑战','Hard')]];
 const types=[['single-choice',tr('单选题','Multiple choice')],['true-false',tr('判断题','True or false')]];
 const dialog=learningDialog53(id?tr('修改题目','Edit question'):tr('新增题目','New question'),'<form id="questionEditForm53">'+target+
  field(tr('题型','Question type'),'<select name="type">'+choices(types,q.type)+'</select>')+
  field(tr('题干','Question'),area('question',q.question,3,true))+
  '<div data-choice-options53>'+field(tr('选项（每行 ID|选项内容，2–12 项）','Choices (2–12, each as ID|choice)'),
   area('options',(q.options||[]).map(item=>item.id+'|'+item.text).join('\n'),4))+'</div>'+
  field(tr('答案（选项 ID、true 或 false）','Answer (option ID, true or false)'),input('answer',String(q.answer),'required'))+
  field(tr('标准解析','Explanation'),area('explanation',q.explanation,4))+
  field(tr('难度','Difficulty'),'<select name="difficulty">'+choices(difficulties,q.difficulty||'')+'</select>')+
  field(tr('分类','Category'),input('category',q.category||'','maxlength="200"'))+
  field(tr('标签（逗号分隔）','Tags (comma separated)'),input('tags',(q.tags||[]).join(',')))+
  field(tr('来源','Source'),input('source',q.source||'','maxlength="2000"'))+
  '<button class="primary" type="submit">'+tr('保存题目','Save question')+'</button></form>');
 const form=dialog.querySelector('form'),type=form.elements.type,button=form.querySelector('[type=submit]');
 const toggle=()=>{dialog.querySelector('[data-choice-options53]').hidden=type.value==='true-false';};
 type.onchange=toggle;toggle();
 form.onsubmit=async event=>{
  event.preventDefault();button.disabled=true;
  try{
   const data=Object.fromEntries(new FormData(form)),fields={
    ...((data.difficulty||q.difficulty)?{difficulty:data.difficulty||undefined}:{}),
    type:data.type,question:data.question,explanation:data.explanation,source:data.source,
    category:data.category,tags:data.tags.split(/[,，]/).map(tag=>tag.trim()).filter(Boolean)
   };
   const answer=data.answer.trim();
   if(data.type==='true-false'){
    if(!['true','false'].includes(answer))throw new Error(tr('判断题答案请输入 true 或 false。','Enter true or false as the answer.'));
    fields.answer=answer==='true';
    if(id)fields.options=undefined;
   }else{
    fields.options=data.options.split('\n').filter(line=>line.trim()).map(line=>{
     const split=line.indexOf('|');
     if(split<1)throw new Error(tr('每行选项请填写 ID|选项内容。','Enter each choice as ID|choice.'));
     return {id:line.slice(0,split).trim(),text:line.slice(split+1).trim()};
    });
    fields.answer=answer;
   }
   if(id){
    if(await isQuestionProtected53(bankId,id))throw new Error(tr('请先提交正在作答的题组。','Submit the active practice group first.'));
    await updateQuestion(bankId,id,fields,{expectedRevision:detail.revision});
   }else{
    const pack=sourceBankId||await ensureManualQuestionPack(data.target);
    await createQuestion(pack,fields);
    bankFiltersFor61(ctx.state.route).offset=0;
   }
   dialog.close();
   if(data.target&&data.target!==learn53.source)await go3(practiceBankRoute61('bank',data.target));
   else await rerenderLearning53();
   toast(tr('题目已保存到本机。','Question saved locally.'));
  }catch(error){toast(error.message);}
  finally{button.disabled=false;}
 };
}
async function beginFilteredReview53(){const size=Number($('#reviewSize53').value);if(!Number.isInteger(size)||size<1||size>200)throw new Error('每组题数为1–200的整数。');await learningRecords53();const matching=filteredIdentities53();for(let i=matching.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[matching[i],matching[j]]=[matching[j],matching[i]];}const questions=[];for(const row of matching){const q=await safeQuestion53(row.bankId,row.questionId);if(q)questions.push({...q,learningBankId:row.bankId,learningQuestionId:row.questionId});if(questions.length>=size)break;}if(!questions.length)throw new Error('当前范围没有仍可练习的题目。');return startReview53(questions,learn53.folders.find(f=>f.id===learn53.folder)?.name||'专项复习',{size});}
async function requireIdlePractice61(){
 if(protectedQuestionIds53().size||(await protectedIdentities53()).size)throw new Error(tr('请先交卷，再更改题库。','Submit the active practice group before changing banks.'));
}
async function deleteBank61(bank){
 if(!await confirmAction(tr('删除自建题库？','Delete this practice bank?'),
  tr('会移除题库和其中导入的题目。已交卷成绩、学习标记和个人笔记保留。','The bank and its imported questions will be removed. Submitted results, marks and notes are kept.'),tr('删除题库','Delete bank')))return;
 await requireIdlePractice61();
 await deletePracticeBank(bank.bank.id);
 await go3(practiceBankRoute61('subject',bank.bank.subject));
}
async function deletePack61(pack){
 if(!await confirmAction(tr('删除题包？','Delete this pack?'),
  tr('会从新练习中移除此题包。已交卷成绩、学习标记和个人笔记保留。','This pack will be removed from new practice. Submitted results, learning marks and notes are kept.'),tr('删除题包','Delete pack')))return;
 await requireIdlePractice61();
 await deleteImportedQuizPack(pack.bank.id);
 await go3(practiceBankRoute61('bank',pack.targetBankId));
}
function movePackDialog61(pack){
 const dialog=learningDialog53(tr('移动题包','Move pack'),'<form><label class="field"><span>'+tr('目标题库','Destination bank')+
  '</span><select name="target" required>'+practiceOptions531(pack.targetBankId)+'</select></label><button class="primary" type="submit">'+tr('移动','Move')+'</button></form>');
 const form=dialog.querySelector('form');
 form.onsubmit=async event=>{
  event.preventDefault();const target=form.elements.target.value,button=form.querySelector('button');button.disabled=true;
  try{
   await requireIdlePractice61();
   await moveImportedQuizPack(pack.bank.id,target);
   dialog.close();
   await go3(practiceBankRoute61('pack',target,pack.bank.id));
  }catch(error){toast(error.message);}
  finally{button.disabled=false;}
 };
}
async function exportBank61(bank){
 const all=new Set([...protectedQuestionIds53(),...await protectedIdentities53()]);
 if(all.has('*')||[...all].some(key=>bank.sourceBankIds.includes(JSON.parse(key)[0])))throw new Error(tr('请先提交此题库中的未交卷练习。','Submit the active practice in this bank before exporting.'));
 const data=await exportPracticeQuestionBank(bank.bank.id);
 download(JSON.stringify(data,null,2),'application/json',data.bank.id+'.json');
}
function bankSubjectFields61(subject=''){
 const other=tr('其他','Other');
 return '<label class="field"><span>'+tr('所属科目','Subject')+'</span><select name="subject" required>'+
  '<option value="" disabled '+(!subject?'selected':'')+'>'+tr('请选择科目','Choose a subject')+'</option>'+subjectOptions531(subject,false)+
  (listPracticeSubjects().some(item=>item.id==='custom')?'':'<option value="custom" '+(subject==='custom'?'selected':'')+'>'+other+'</option>')+
  '<option value="new">'+tr('新建科目…','New subject…')+'</option></select></label>'+
  '<label class="field" data-new-subject531 hidden><span>'+tr('新科目名称','New subject name')+'</span><input name="subjectName" maxlength="100" disabled></label>';
}
function bindBankSubject61(form,enable=()=>true){
 const subject=form.elements.subject,input=form.elements.subjectName,label=form.querySelector('[data-new-subject531]');
 const sync=()=>{
  const isNew=enable()&&subject.value==='new';
  label.hidden=!isNew;input.disabled=!isNew;input.required=isNew;
 };
 subject.addEventListener('change',sync);sync();
 return sync;
}
function newPracticeBankDialog531(subject=''){
 const dialog=learningDialog53(tr('新建题库','New bank'),'<form id="newPracticeBank531"><label class="field"><span>'+tr('题库名称','Bank name')+
  '</span><input name="name" maxlength="200" required></label>'+bankSubjectFields61(subject)+
  '<button type="submit" class="primary">'+tr('创建题库','Create bank')+'</button></form>');
 const form=dialog.querySelector('form'),button=form.querySelector('button');
 bindBankSubject61(form);
 form.onsubmit=async event=>{
  event.preventDefault();button.disabled=true;
  try{
   const bank=await createPracticeBank(Object.fromEntries(new FormData(form)));
   dialog.close();await go3(practiceBankRoute61('bank',bank.id));
  }catch(error){toast(error.message);}
  finally{button.disabled=false;}
 };
}
async function importLearningJSON53(file){
 if(file.size>12*1024*1024)throw new Error(tr('题库文件超过 12 MB。','The bank file exceeds 12 MB.'));
 const task=tasks.start(tr('读取题库 JSON','Reading bank JSON'));
 try{
  const parsed=await parseTaskFile(file,task);
  task.succeed(tr('文件已读取','File read'));
  await openBankImport61(parsed);
 }catch(error){task.fail(error);throw error;}
}
async function openBankImport61(parsed){
 if(!parsed||typeof parsed!=='object'||[parsed.bank,parsed.patch,parsed.book,parsed.quotes,parsed.examSchedule].filter(Boolean).length!==1||(!parsed.bank&&!parsed.patch)){
  throw new Error(tr('请选择单一题包或题目补丁 JSON。','Choose a JSON file for one question pack or patch.'));
 }
 await requireIdlePractice61();
 if(parsed.patch){await applyBankImport61(parsed,{});return;}
 const clean=validateQuizBank(parsed);
 const view=resolvePracticeBankView61(ctx.state.route);
 const assigned=listImportedQuizPackSummaries().find(item=>item.bank.id===clean.bank.id||item.bank.id==='local-pack-'+clean.bank.id);
 const fallback=listPracticeBankSummaries().find(item=>item.origin==='official'&&item.bank.subject===clean.bank.subject&&item.bank.section===clean.bank.section);
 const destination=assigned?.targetBankId||view?.bank?.bank.id||fallback?.bank.id||'';
 const dialog=learningDialog53(tr('选择导入位置','Choose import destination'),'<p>'+esc(clean.bank.name)+' · '+questionCount61(clean.questions.length)+'</p>'+
  '<form id="bankImportForm61"><label class="field"><span>'+tr('目标题库','Destination bank')+'</span><select name="target" required>'+
  '<option value="" disabled '+(!destination?'selected':'')+'>'+tr('请选择题库','Choose a bank')+'</option>'+practiceOptions531(destination)+
  '<option value="new">'+tr('新建题库并导入…','Create a bank and import…')+'</option></select></label>'+
  '<fieldset data-bank-import-new61 hidden><legend>'+tr('新题库','New bank')+'</legend><label class="field"><span>'+tr('题库名称','Bank name')+
  '</span><input name="name" maxlength="200" value="'+esc(clean.bank.name)+'"></label>'+bankSubjectFields61((view?.kind==='subject'&&view.available?view.id:view?.bank?.bank.subject)||'')+'</fieldset>'+
  '<button class="primary" type="submit">'+tr('预检导入','Compare import changes')+'</button></form>');
 const form=dialog.querySelector('form'),fields=form.querySelector('fieldset');
 const syncSubject=bindBankSubject61(form,()=>form.elements.target.value==='new');
 const sync=()=>{const create=form.elements.target.value==='new';fields.hidden=!create;fields.disabled=!create;form.elements.name.required=create;syncSubject();};
 form.elements.target.onchange=sync;sync();
 form.onsubmit=async event=>{
  event.preventDefault();
  const values=Object.fromEntries(new FormData(form));
  const options=values.target==='new'
   ? {newBankName:values.name.trim(),newBankSubject:values.subject,newBankSubjectName:values.subjectName}
   : {targetBankId:values.target};
  dialog.close();
  try{await applyBankImport61(clean,options);}catch(error){toast(error.message);}
 };
}
async function applyBankImport61(parsed,options){
 let plan;
 try{plan=await prepareResourceImport(parsed,options);}
 catch(error){
  if(error.code!=='QUESTION_UPDATE_CONFLICT')throw error;
  conflictDialog61(parsed,options,error.conflicts);return;
 }
 const text=resourceImportSummary(plan);
 if(!await confirmAction(tr('确认题库变更？','Apply these question changes?'),text,tr('提交更新','Apply changes')))return;
 await commitBankImport61(plan);
}
function conflictDialog61(parsed,options,conflicts){
 const title=tr('题目存在本地修改','Local question changes');
 const summary=tr('以下本地修改与导入文件冲突。取消时保留所有本地内容。','These local edits conflict with the imported file. Cancel to keep all local content.');
 const rows=conflicts.slice(0,50).map(item=>'<article><strong>'+esc(item.local?.question||item.incoming?.question||item.questionId)+'</strong>'+
  '<p>'+tr('本机：','Local: ')+esc(item.local?.explanation||item.local?.question||tr('已删除','Deleted'))+'</p>'+
  '<p>'+tr('导入：','Incoming: ')+esc(item.incoming?.explanation||item.incoming?.question||tr('已删除','Deleted'))+'</p></article>').join('');
 const dialog=learningDialog53(title,'<p>'+summary+'</p>'+rows+'<div class="actions"><button data-conflict-keep53>'+tr('保留本机，取消','Keep local and cancel')+
  '</button><button class="danger-button" data-conflict-incoming53>'+tr('比较采用导入内容','Compare using incoming edits')+'</button></div>');
 dialog.querySelector('[data-conflict-keep53]').onclick=()=>dialog.close();
 dialog.querySelector('[data-conflict-incoming53]').onclick=async()=>{
  dialog.close();
  try{
   const plan=await prepareResourceImport(parsed,{...options,resolveLocalConflicts:'incoming'});
   if(await confirmAction(tr('覆盖冲突的本地修改？','Replace conflicting local edits?'),resourceImportSummary(plan),tr('采用导入内容','Use incoming edits')))await commitBankImport61(plan);
  }catch(error){toast(error.message);}
 };
}
async function commitBankImport61(plan){
 await requireIdlePractice61();
 const record=await applyPreparedResourceImport(plan);
 const target=listImportedQuizPackSummaries().find(item=>item.bank.id===record.bank.id)?.targetBankId;
 if(target&&!plan.isPatch)await go3(practiceBankRoute61('bank',target));
 else await rerenderLearning53();
 toast(tr('题目已保存到本机。','Questions saved locally.'));
}
function liveNoteHost53(host){return host.isConnected!==false;}
async function noteDraftForHost53(bankId,id){
 const key=identity53(bankId,id),existing=noteDrafts53.get(key);
 if(existing){for(const host of existing.hosts||[])if(!liveNoteHost53(host))existing.hosts.delete(host);if(existing.dirty||existing.hosts?.size)return existing;}
 if(noteLoads53.has(key))return noteLoads53.get(key);
 const generation=noteGeneration53,edit=existing?.editRevision||0;
 const pending=(async()=>{
  const value=await getQuestionLearning(bankId,id);if(generation!==noteGeneration53)return null;
  // Never replace the object captured by an active input handler. A read that
  // started before the user typed is no longer allowed to refresh its contents.
  let draft=noteDrafts53.get(key);
  if(draft){if(!draft.dirty&&(draft.editRevision||0)===edit&&!draft.hosts?.size){draft.text=value.note?.text||'';draft.revision=value.noteRevision;draft.error=null;}return draft;}
  draft={bankId,id,text:value.note?.text||'',revision:value.noteRevision,editRevision:0,dirty:false,error:null,timer:null,chain:Promise.resolve(),hosts:new Set()};
  noteDrafts53.set(key,draft);
  for(const [old,item]of noteDrafts53)if(noteDrafts53.size>30&&old!==key&&!item.dirty&&![...(item.hosts||[])].some(liveNoteHost53))noteDrafts53.delete(old);
  return draft;
 })();noteLoads53.set(key,pending);
 try{return await pending;}finally{if(noteLoads53.get(key)===pending)noteLoads53.delete(key);}
}
function bindNoteHost53(host){
 const bankId=host.dataset.note53Bank,id=host.dataset.note53Question,key=identity53(bankId,id),previous=noteHostBindings53.get(host);
 if(previous?.key===key&&previous.generation===noteGeneration53){if(previous.loading)return previous.promise;if(previous.bound&&host.querySelector('[data-note-editor53]'))return previous.promise;}
 const binding={key,generation:noteGeneration53,loading:true,bound:false,promise:null};noteHostBindings53.set(host,binding);
 const alive=()=>liveNoteHost53(host)&&binding.generation===noteGeneration53&&noteHostBindings53.get(host)===binding;
 binding.promise=(async()=>{
  const protectedQ=await isQuestionProtected53(bankId,id);if(!alive())return;
  if(protectedQ){host.innerHTML='<h3>我的笔记</h3><p>此题属于尚未交卷的练习，提交后显示笔记。</p>';return;}
  const draft=await noteDraftForHost53(bankId,id);if(!alive()||!draft)return;
  draft.hosts.add(host);
  host.innerHTML='<h3>我的笔记</h3><textarea rows="5" maxlength="64000" aria-label="我的笔记" data-note-editor53>'+esc(draft.text)+'</textarea><p data-note-status53 role="status">'+esc(draft.error?'保存失败：'+draft.error.message:draft.dirty?'有未保存修改':'已保存到本机')+'</p><div class="actions"><button data-note-save53>保存笔记</button><button data-note-delete53>删除笔记内容</button></div>';
  const input=host.querySelector('textarea');
  input.oninput=()=>{draft.text=input.value;draft.editRevision++;draft.dirty=true;draft.error=null;host.querySelector('[data-note-status53]').textContent='有未保存修改';clearTimeout(draft.timer);draft.timer=setTimeout(()=>commitNote53(draft).catch(()=>{}),500);};
  input.onblur=()=>commitNote53(draft).catch(()=>{});
  host.querySelector('[data-note-save53]').onclick=()=>commitNote53(draft).catch(e=>toast(e.message));
  host.querySelector('[data-note-delete53]').onclick=async()=>{if(await confirmAction('删除这题的笔记内容？','仅清空个人笔记，不更改标准解析和答题记录。','清空笔记')){draft.text='';draft.editRevision++;draft.dirty=true;input.value='';await commitNote53(draft).catch(e=>toast(e.message));}};
  binding.bound=true;
 })().finally(()=>{binding.loading=false;});return binding.promise;
}
export {bindNoteHost53};

function noteStatus53(draft,text){for(const host of document.querySelectorAll('[data-note53-bank]'))if(host.dataset.note53Bank===draft.bankId&&host.dataset.note53Question===draft.id){const status=host.querySelector('[data-note-status53]');if(status)status.textContent=text;}}
function commitNote53(draft){clearTimeout(draft.timer);draft.timer=null;if(!draft.dirty)return draft.chain;const text=draft.text;const run=async()=>{if(!draft.dirty&&draft.text===text)return;if(await isQuestionProtected53(draft.bankId,draft.id))throw new Error('练习尚未提交，暂不能修改此题的笔记。');noteStatus53(draft,'正在保存…');try{const result=await saveQuestionNote(draft.bankId,draft.id,text,{expectedRevision:draft.revision});draft.revision=result.revision;draft.error=null;if(draft.text===text)draft.dirty=false;noteStatus53(draft,draft.dirty?'有未保存修改':'已保存到本机');}catch(error){draft.error=error;draft.dirty=true;noteStatus53(draft,'保存失败：'+error.message);throw error;}};const pending=trackLearning53(draft.chain.then(run,run));draft.chain=pending.catch(()=>{});return pending;}
async function flushLearning53(){while(true){const dirty=[...noteDrafts53.values()].filter(d=>d.dirty);if(dirty.length)await Promise.all(dirty.map(commitNote53));if(learningPending53.size)await Promise.all([...learningPending53]);if(![...noteDrafts53.values()].some(d=>d.dirty)&&!learningPending53.size)return;}}
function hasPendingLearning53(){return learningPending53.size>0||[...noteDrafts53.values()].some(d=>d.dirty);}
function bindLearning53(){
 bindLearningBroadcast53();
 for(const menu of bankMenu61)menu.destroy();
 bankMenu61=[];
 bindBankView61();
 bindReviewList61();
 bindQuestionActions61();
 bindHistoryList61();
 bindPracticeStats61();
 const handle=(selector,fn)=>$$(selector).forEach(button=>button.onclick=async event=>{
  button.disabled=true;
  try{await fn(button,event);}catch(error){toast(error.message);}
  finally{button.disabled=false;}
 });
 $$('[data-note53-bank]').forEach(host=>bindNoteHost53(host).catch(error=>{host.textContent=tr('笔记读取失败：','Could not read notes: ')+error.message;}));
 const reviewSelects={
  reviewScope53:'scope',reviewSource53:'source',reviewPack53:'pack',reviewSubject53:'subject',reviewFolder53:'folder'
 };
 for(const [id,key] of Object.entries(reviewSelects)){
  const input=$('#'+id);
  if(!input)continue;
  input.onchange=()=>{
   learn53[key]=input.value;
   if(key==='source'){learn53.reviewSource=input.value;learn53.pack='';}
   learn53.offset=0;
   rerenderLearning53().catch(error=>toast(error.message));
  };
 }
 const setOffset=async offset=>{
  learn53.offset=offset;
  if(ctx.state.route.startsWith('question-bank:'))bankFiltersFor61(ctx.state.route).offset=offset;
  await rerenderLearning53();
 };
 handle('[data-learning-prev53]',()=>setOffset(Math.max(0,learn53.offset-30)));
 handle('[data-learning-next53]',()=>setOffset(learn53.nextOffset));
 handle('[data-review-start53]',beginFilteredReview53);
 const wrongForm=$('#wrongEditor60');
 if(wrongForm)wrongForm.onsubmit=async event=>{
  event.preventDefault();const button=wrongForm.querySelector('[type=submit]');button.disabled=true;
  try{await saveWrongDetails60(false);}catch(error){toast(error.message);}
  finally{button.disabled=false;}
 };
 handle('[data-wrong-defer60]',()=>saveWrongDetails60(true));
 handle('[data-detail-favorite53]',async()=>{
  const {bankId,questionId}=learn53.detail;
  await favoriteQuestion53(bankId,questionId);await rerenderLearning53();
 });
 const file=$('#bankJSON53');
 if(file)file.onchange=async()=>{
  try{if(file.files[0])await importLearningJSON53(file.files[0]);}
  catch(error){toast(error.message);}
  finally{file.value='';}
 };
 handle('[data-history-prev53]',()=>{learn53.offset=Math.max(0,learn53.offset-30);render();});
 handle('[data-history-next53]',()=>{learn53.offset+=30;render();});
}
async function searchLearning53(keyword,{limit=30}={}){await initializeResources({metadataOnly:true});const term=String(keyword).trim();if(!term)return [];const protectedIds=await protectedIdentities53(),marks=await storage.getPrefix('quiz:mark:'),results=[],questionLimit=Math.max(1,Math.floor(limit/2));for(const source of sourceSummaries53()){let offset=0;do{const page=await queryQuestions(source.bank.id,{offset,limit:Math.max(1,Math.min(30,questionLimit-results.length)),keyword:term});for(const q of page.items)if(!protectedIds.has(identity53(source.bank.id,q.id)))results.push({group:pendingMark53(marks[quizMarkKey(source.bank.id,q.id)]||{})?'错题':'题库',title:q.question,text:q.explanation,route:questionRoute53(source.bank.id,q.id),bankId:source.bank.id,questionId:q.id});offset=page.nextOffset;}while(offset!==null&&results.length<questionLimit);if(results.length>=questionLimit)break;}const notes=await storage.getPrefix('question:note:');for(const note of Object.values(notes))if(!protectedIds.has(identity53(note.bankId,note.questionId))&&note.text.toLocaleLowerCase().includes(term.toLocaleLowerCase()))results.push({group:'个人笔记',title:sourceName53(note.bankId)+' · '+note.questionId,text:note.text,route:questionRoute53(note.bankId,note.questionId),bankId:note.bankId,questionId:note.questionId});const finalGuard=await protectedIdentities53(),memory=protectedQuestionIds53();if(memory.has('*'))return [];return results.filter(row=>!finalGuard.has(identity53(row.bankId,row.questionId))&&!memory.has(identity53(row.bankId,row.questionId))).slice(0,limit);}

export {prepareLearning53,learningPage53,bindLearning53,flushLearning53,hasPendingLearning53,refreshLearningOverview53,searchLearning53,isQuestionProtected53,protectedIdentities53,calculateLearningStats53,setMastery53,saveFolder53,setFolderQuestion53,questionRoute53,renamePracticeBank53,practicePath53,openBankImport61};

function resetLearning53(){bankViewFilters61.clear();learn53.historyOffset=0;learn53.reviewOffset=0;noteGeneration53++;noteHostBindings53=new WeakMap();noteLoads53.clear();for(const draft of noteDrafts53.values())clearTimeout(draft.timer);noteDrafts53.clear();learn53.detail=null;learn53.noteData=null;learn53.rows=[];learn53.marks=[];learn53.history=[];learn53.folders=[];learn53.protected=new Set();learn53.offset=0;}
function getPendingLearningRecords53(){const records={};for(const draft of noteDrafts53.values())if(draft.dirty)records['question:note:'+draft.bankId+'/'+draft.id]={schemaVersion:1,bankId:draft.bankId,questionId:draft.id,text:draft.text,updatedAt:new Date().toISOString()};return records;}
export {resetLearning53,getPendingLearningRecords53};

let learningBroadcast53=null,learningBroadcastBound53=false;
function bindLearningBroadcast53(){if(learningBroadcastBound53||typeof window==='undefined'||typeof window.addEventListener!=='function')return;learningBroadcastBound53=true;
 if(typeof BroadcastChannel!=='undefined'){learningBroadcast53=new BroadcastChannel('qicheng-learning-53');learningBroadcast53.unref?.();learningBroadcast53.onmessage=async()=>{try{const ids=await protectedIdentities53();updateExternalProtected53(ids);learn53.protected=ids;for(const host of document.querySelectorAll('[data-note53-bank]'))if(ids.has(identity53(host.dataset.note53Bank,host.dataset.note53Question)))host.innerHTML='<h3>我的笔记</h3><p>此题正在其他窗口作答，交卷后再显示笔记。</p>';if(ctx.state?.route?.startsWith('question:')||ctx.state?.route?.startsWith('quiz-history:')||ctx.state?.route==='quiz')render();}catch{}};}
 window.addEventListener('qicheng-local-write',()=>{queueMicrotask(()=>{const keys=storage.lastCommit?.()?.keys||[];if(keys.some(k=>k==='quiz:draft:active'||k.startsWith('quiz:record:')))learningBroadcast53?.postMessage('draft-state-changed');});});
}
