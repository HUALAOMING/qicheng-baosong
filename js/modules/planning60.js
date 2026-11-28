import {showQichengDialog} from '../utils/browser-dialog.js';
import {esc,tr,uid,toast,input,icon3} from '../utils/helpers.js';
import {ctx} from '../state.js';
import {storage} from '../storage.js';
import {safetyRead60} from '../safety60.js';
import {list60,get60,put60,batch60} from '../workbench-data60.js';
import {calendarDay60,countdown60,dateKeyInZone60,goalMeasure60,planStageOrder60,planStageWindow60,planQuantified60} from '../planning-model60.js';
import {stageTaskSummary60} from '../task-model60.js';
import {todayTasks60} from './tasks60.js';
import {getDueReviewCount60} from '../learning-metrics60.js';
import {getHomeCountdown} from './home.js';
import {bindStageHome60} from './stage-home60.js';
import {readHomeRecentStatus60} from './journal.js';
import {confirmAction,go3,render} from '../app.js';

const planNames60 = {plans:['总目标','Overall goal'],stages:['学习阶段','Stage'],goals:['阶段目标','Objective'],events:['倒计时','Countdown']};
const planStates60 = {planned:['未开始','Planned'],active:['进行中','Active'],done:['已完成','Completed'],paused:['暂停','Paused']};
const planSources60 = {manual:['手动更新','Manual progress'],tasks:['已完成任务数','Completed tasks'],questions:['实际答题数','Questions answered'],accuracy:['实际正确率（%）','Accuracy (%)'],focus:['有效专注时长（小时）','Focus hours']};
const planTypes60 = {milestone:['完成事项','Checklist item'],quantity:['数量','Quantity'],score:['成绩','Score'],time:['时间','Time'],custom:['自定义','Custom']};
const planImportance60={high:['重要','High'],normal:['普通','Normal'],low:['次要','Low']};
const planReviewFields60=[['result','目标完成情况','Objectives reached'],['outcome','实际学习成果','Learning outcomes'],['issues','存在的问题','Difficulties'],['strengthen','需要强化的内容','Areas to strengthen'],['next','下一阶段调整','Next steps']];
let planner60={plans:[],stages:[],goals:[],events:[],tasks:[],sessions:[],activities:[],today:{rows:[],done:0,open:0},pref:null,due:null};
const planRequests60={overview:0,full:0};
const openStages60=new Map();
const overviewStageKey60='qicheng-overview-stage60';
let overviewStageId60='';
try{overviewStageId60=localStorage.getItem(overviewStageKey60)||'';}catch{}
function planLocalToday60(){return dateKeyInZone60(Date.now());}
async function preparePlanning60(home=false) {
  const scope=home?'overview':'full', request=++planRequests60[scope];
  const route=ctx.state?.route;
  const [plans,stages,goals,events,pref,today,due]=await Promise.all([list60('plans'),list60('stages'),list60('goals'),list60('events'),get60('plannerPrefs','home'),todayTasks60(),getDueReviewCount60()]);
  stages.sort(planStageOrder60);
  const day=planLocalToday60();
  const {active,next}=planStageWindow60(stages,day);
  const relevant=home?(next?[next]:active):stages;
  const [templates,instances]=relevant.length?await Promise.all([list60('tasks'),list60('taskInstances')]):[[],[]];
  const summaries=new Map(relevant.map(stage=>{
    const ids=goals.filter(g=>g.stageId===stage.id).map(g=>g.id);
    return [stage.id,stageTaskSummary60(templates,instances,ids,stage.start,stage.end,stage.id)];
  }));
  const linkedGoals=new Set(relevant.map(s=>s.id));
  const sources=new Set(goals.filter(g=>linkedGoals.has(g.stageId)).map(g=>g.source));
  const [sessions,activities]=await Promise.all([sources.has('focus')?list60('focusSessions'):[],sources.has('questions')||sources.has('accuracy')?list60('activities'):[]]);
  const legacy=!pref?.legacyConverted&&!events.some(event=>event.id==='legacy-countdown')&&await readLegacyPlanEvent60();
  if(legacy)events.push(legacy);
  if(request===planRequests60[scope]&&(!home||ctx.state?.route===route)){
    planner60={plans,stages,goals,events,pref,today,due,sessions,activities,tasks:instances,summaries,day};
  }
}
function currentPlanStage60(active,next){
  return active.find(stage=>stage.id===overviewStageId60)||active[0]||next||null;
}
function stageOverview60(){
  const {stages,day:today=planLocalToday60()}=planner60;
  const {active,next}=planStageWindow60(stages,today);
  const current=currentPlanStage60(active,next);
  const goals=current?planner60.goals.filter(goal=>goal.stageId===current.id).map(goal=>({
    goal,measure:planGoalProgress60(goal),quantified:planQuantified60(goal)
  })):[];
  return {current,active,upcoming:!!next,today,goals,total:goals.length,
    complete:goals.filter(({measure})=>measure.complete).length,stageCount:stages.length,
    daysRemaining:current&&!next?calendarDay60(current.end)-calendarDay60(today):null};
}
function chooseOverviewStage60(id){
  overviewStageId60=id;
  try{localStorage.setItem(overviewStageKey60,id);}catch{}
}
async function showPlanStage60(id){
  if(id)openStages60.set(id,true);
  await go3('planning60');
  if(!id||ctx.state.route!=='planning60')return;
  const stage=document.querySelector('[data-plan-stage60="'+CSS.escape(id)+'"]');
  stage?.scrollIntoView({block:'start'});
  stage?.querySelector('summary')?.focus({preventScroll:true});
}
async function setPlanGoalChecked60(id,checked){
  const goal=planner60.goals.find(row=>row.id===id);
  if(!goal||planQuantified60(goal))throw Error(tr('请在学习规划中更新目标进度。','Update the objective’s progress in your study plan.'));
  const saved=await put60('goals',{...goal,checked},goal.rev);
  const position=planner60.goals.findIndex(row=>row.id===id);
  if(position>=0&&planner60.goals[position].rev<saved.rev)planner60.goals[position]=saved;
  openStages60.set(goal.stageId,true);
}
function planCountdownText60(event) {
  const {days,minutes,ended}=countdown60(event);
  if(ended)return tr('已结束','Ended');
  if(minutes!==null&&days<1)return Math.floor(minutes/60)+tr(' 小时 ',' h ')+(minutes%60)+tr(' 分',' min');
  return days===0?tr('今天','Today'):days+tr(' 天',' days');
}
async function readLegacyPlanEvent60(){
  const legacy=await storage.get('settings:countdown')||getHomeCountdown();
  return legacy.date?{id:'legacy-countdown',title:legacy.name||tr('目标日期','Target date'),date:legacy.date,
    zone:Intl.DateTimeFormat().resolvedOptions().timeZone,legacy:true,importance:'normal'}:null;
}
function activePlanEvent60(event){
  return event&&!countdown60(event).ended?event:null;
}
function planMainEvent60(){
  const id=planner60.pref?.eventId??'legacy-countdown';
  return activePlanEvent60(planner60.events.find(event=>event.id===id));
}
async function readMainPlanEvent60(){
  const pref=await get60('plannerPrefs','home');
  const id=pref?.eventId??'legacy-countdown';
  if(!id)return null;
  const event=await get60('events',id);
  if(event||id!=='legacy-countdown'||pref?.legacyConverted)return activePlanEvent60(event);
  return activePlanEvent60(await readLegacyPlanEvent60());
}
function planGoalProgress60(g){
  const stage=planner60.stages.find(s=>s.id===g.stageId);
  const rows={...planner60,taskCount:planner60.summaries?.get(g.stageId)?.doneByGoal[g.id]||0};
  if(stage){
    const within=date=>date>=stage.start&&date<=stage.end;
    if(g.source==='focus')rows.sessions=rows.sessions.filter(s=>within(s.date));
    if(g.source==='questions'||g.source==='accuracy')rows.activities=rows.activities.filter(a=>within(dateKeyInZone60(new Date(a.submittedAt))));
  }
  return goalMeasure60(g,rows);
}
function planGoalMeter60(goal,measure){
  if(!planQuantified60(goal))return '';
  const {value,percent}=measure;
  return '<div class="plan-meter60"><progress max="100" value="'+percent+'" aria-label="'+esc(goal.title)+'"></progress><small>'+Number(value.toFixed(2))+' / '+goal.target+' · '+tr(...(planSources60[goal.source]||planSources60.manual))+'</small></div>';
}
function planSortedEvents60(){
  return [...planner60.events].sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||''));
}
function planningNav60(route) {
  const tabs=[['planning60','目标、阶段与里程碑','Goals, stages and milestones'],['tasks60','每日任务','Daily tasks'],['focus60','专注计时','Focus timer']];
  return '<nav class="learning-nav53" aria-label="'+tr('学习规划','Study plan')+'">'+tabs.map(([id,zh,en])=>'<button type="button" data-go3="'+id+'" '+(route===id?'aria-current="page"':'')+'>'+tr(zh,en)+'</button>').join('')+'</nav>';
}
function planRouteButton60(route,zh,en){
  return '<button type="button" data-go3="'+route+'">'+tr(zh,en)+'</button>';
}
function planHome60(){
  const next=planSortedEvents60().find(e=>!countdown60(e).ended);
  const {rows,done,open}=planner60.today;
  const tasks=rows.length?'<ul class="plan-today-tasks60">'+rows.slice(0,4).map(row=>
    '<li data-task-complete60="'+Boolean(row.done)+'"><span aria-hidden="true">'+(row.done?'✓':'○')+'</span><span>'+esc(row.title)+'</span></li>').join('')+'</ul>':
    '<p class="plan-today-empty60">'+tr('今天还没有安排任务。','No tasks scheduled for today yet.')+'</p>';
  const review=planRouteButton60('training60','到期复习题','Due for review').replace('data-go3','data-review-due60 data-go3').replace('</button>',' · '+(planner60.due??'—')+'</button>');
  return '<section class="panel plan-workbench60" id="homeWorkbench60"><header class="home-section-title"><h2>'+tr('今日备考','Today’s study')+'</h2>'+planRouteButton60('planning60','学习规划','Study plan')+'</header>'+
    '<div class="plan-today-summary60"><h3>'+tr('今日任务','Today’s tasks')+'</h3><p>'+done+tr(' 项完成 · ',' completed · ')+open+tr(' 项待办',' open')+'</p></div>'+tasks+
    (next?'<div class="plan-next-event60"><span>'+tr('下一项倒计时','Next countdown')+'</span><strong>'+esc(next.title)+'</strong>'+planTimedLabel60(next)+'</div>':'')+
    '<div class="actions ui-even-actions plan-quick-actions60">'+planRouteButton60('tasks60','管理任务','Manage tasks')+planRouteButton60('focus60','开始专注','Focus timer')+planRouteButton60('training60','学习训练','Practice')+review+'</div></section>';
}
function planAction60(kind,row,{label,stageId='',primary=false,quiet=false}={}){
  const [zh,en]=planNames60[kind];
  const text=label??tr(row?'编辑':'添加'+zh,row?'Edit':'Add '+en.toLowerCase());
  const accessible=label||tr('编辑'+zh+(row?' '+row.title:''),'Edit '+en.toLowerCase()+(row?' '+row.title:''));
  return '<button type="button" class="'+(primary?'primary':quiet?'plan-quiet60':'')+'" data-plan-edit60="'+kind+'" data-id="'+esc(row?.id||'')+'"'+(stageId?' data-plan-for-stage60="'+esc(stageId)+'"':'')+' aria-label="'+esc(row?accessible:text)+'">'+esc(text)+'</button>';
}
function planGoalRow60(goal,measure){
  const title=esc(goal.title);
  const heading=planQuantified60(goal)?'<strong class="plan-goal-name60">'+title+'</strong>':
    '<label class="plan-goal-check60"><input type="checkbox" data-goal-check60="'+esc(goal.id)+'"'+(measure.complete?' checked':'')+'><span>'+title+'</span></label>';
  return '<li class="plan-goal60" data-goal-complete60="'+measure.complete+'">'+heading+planAction60('goals',goal,{quiet:true})+
    (goal.condition?'<p class="plan-goal-condition60">'+esc(goal.condition)+'</p>':'')+planGoalMeter60(goal,measure)+'</li>';
}
function planStage60(stage,index,openByDefault){
  const goals=planner60.goals.filter(g=>g.stageId===stage.id);
  const measures=goals.map(g=>planGoalProgress60(g));
  const completed=measures.filter(g=>g.complete).length;
  const {total,done,important:pending}=planner60.summaries?.get(stage.id)||{total:0,done:0,important:[]};
  const milestones=planSortedEvents60().filter(e=>e.stageId===stage.id);
  const open=openStages60.get(stage.id)??openByDefault;
  const day=planner60.day||planLocalToday60();
  const status=stage.start>day?'planned':stage.end<day?'ended':'active';
  const titleStatus=status==='ended'?tr('已结束','Ended'):tr(...planStates60[status]);
  const details=[['notes','备注','Notes'],['focus','学习重点','Study focus'],['description','描述','Description'],['metric','量化指标','Metrics'],['condition','完成条件','Completion criteria'],...planReviewFields60].filter(([key])=>stage[key]);
  return '<article class="plan-stage60" data-plan-stage60="'+esc(stage.id)+'" data-stage-status60="'+status+'"><details data-stage-disclosure60="'+esc(stage.id)+'"'+(open?' open':'')+'>'+
    '<summary><span class="plan-node60" aria-hidden="true">'+(index+1)+'</span>'+
    '<span class="plan-stage-name60"><strong>'+esc(stage.title)+'</strong><span class="plan-stage-dates60"><time datetime="'+esc(stage.start)+'">'+esc(stage.start)+'</time> – <time datetime="'+esc(stage.end)+'">'+esc(stage.end)+'</time></span></span>'+
    '<span class="plan-stage-status60">'+titleStatus+'</span><span class="plan-stage-chevron60" aria-hidden="true">'+icon3('chevron')+'</span></summary>'+
    '<div class="plan-stage-body60"><div class="plan-section-head60"><div><h3>'+tr('阶段目标','Objectives')+'</h3>'+
    '<p class="hint" data-stage-progress60>'+tr('目标完成 ','Objectives complete ')+completed+' / '+goals.length+'<span aria-hidden="true"> · </span>'+tr('任务完成 ','Tasks complete ')+done+' / '+total+'</p></div>'+planAction60('stages',stage,{label:tr('编辑阶段','Edit stage'),quiet:true})+'</div>'+
    (goals.length?'<ul class="plan-goals60">'+goals.map((g,i)=>planGoalRow60(g,measures[i])).join('')+'</ul>':'<p class="hint">'+tr('还没有阶段目标。','No objectives yet.')+'</p>')+
    planAction60('goals',null,{stageId:stage.id})+
    (pending.length?'<p class="hint">'+tr('待完成的重要任务','Important open tasks')+' · '+pending.slice(0,5).map(esc).join('、')+'</p>':'')+
    (milestones.length?'<div class="plan-stage-milestones60"><h3>'+tr('关联倒计时','Linked countdowns')+'</h3><ul>'+milestones.map(e=>'<li><span><strong>'+esc(e.title)+'</strong><small>'+esc(e.date)+' · '+planTimedLabel60(e)+'</small></span>'+planAction60('events',e,{quiet:true})+'</li>').join('')+'</ul></div>':'')+
    (details.length?'<details class="plan-stage-notes60"><summary>'+tr('阶段备注与资料','Stage notes and details')+'</summary><dl>'+details.map(([key,zh,en])=>'<div><dt>'+tr(zh,en)+'</dt><dd>'+esc(stage[key])+'</dd></div>').join('')+'</dl></details>':'')+
    '</div></details></article>';
}
function planTimedLabel60(e){return '<span data-plan-time60="'+esc(e.id)+'">'+planCountdownText60(e)+'</span>';}
function planEventRow60(e) {
  const main=e.id===(planner60.pref?.eventId??'legacy-countdown'),ended=countdown60(e).ended;
  return '<article class="plan-event60" data-event60="'+esc(e.id)+'" data-ended60="'+ended+'"><div><strong>'+esc(e.title)+'</strong>'+
    '<p class="plan-event-date60"><time datetime="'+esc(e.date)+'">'+esc(e.date)+'</time>'+[e.time,e.zone].filter(Boolean).map(value=>' · '+esc(value)).join('')+'</p><p class="plan-event-remaining60">'+planTimedLabel60(e)+'</p>'+
    ([e.category,e.notes].some(Boolean)?'<p class="hint">'+esc([e.category,e.notes].filter(Boolean).join(' · '))+'</p>':'')+'</div>'+
    '<div class="plan-event-actions60">'+(!ended?'<button type="button" class="plan-quiet60" data-plan-primary60="'+esc(e.id)+'" '+(main?'disabled':'')+'>'+tr(main?'首页展示中':'设为首页倒计时',main?'Showing on Home':'Show on Home')+'</button>':'')+planAction60('events',e,{quiet:true})+'</div></article>';
}
function planningPage60(){
  const events=planSortedEvents60(),active=events.filter(e=>!countdown60(e).ended),historic=events.filter(e=>countdown60(e).ended);
  const {active:activeStages,next}=planStageWindow60(planner60.stages,planner60.day||planLocalToday60());
  const defaultStage=currentPlanStage60(activeStages,next)||planner60.stages[0];
  return '<div id="planning60"><header class="page-head"><div><h1>'+tr('学习规划','Study plan')+'</h1></div></header>'+
    '<section class="plan-destination60">'+input('profile.targetSchool',tr('理想大学','Target university'),ctx.state.profile.targetSchool,'','text','maxlength="160" aria-describedby="planDestinationHint60"')+
    '<button type="button" data-action="save">'+tr('保存进度','Save progress')+'</button><p class="hint" id="planDestinationHint60">'+tr('与个人资料中的目标院校共用，编辑后点击「保存进度」。','Shared with your profile. Select Save progress to keep changes.')+'</p></section>'+
    '<div class="plan-layout60"><section class="plan-stages60"><div class="plan-section-head60"><h2>'+tr('学习阶段','Stages')+'</h2>'+
    planAction60('stages',null,{primary:true})+'</div>'+
    (planner60.stages.length?'<div class="plan-timeline60">'+planner60.stages.map((stage,index)=>planStage60(stage,index,stage===defaultStage)).join('')+'</div>':'<p class="plan-empty60">'+tr('添加一个学习阶段，设定起止日期和要完成的目标。','Add a stage with dates and objectives.')+'</p>')+'</section>'+
    '<section class="plan-events60"><div class="plan-section-head60"><h2>'+tr('倒计时与里程碑','Countdowns and milestones')+'</h2>'+planAction60('events')+'</div>'+
    (active.length?'<div class="plan-event-list60">'+active.map(planEventRow60).join('')+'</div>':'<p class="plan-empty60">'+tr('在这里记录考试、材料提交等重要日期。','Keep track of exams and other deadlines.')+'</p>')+
    (historic.length?'<details class="plan-history60"><summary>'+tr('已结束','Past events')+' · '+historic.length+'</summary>'+historic.map(planEventRow60).join('')+'</details>':'')+'</section></div>'+
    (planner60.plans.length?'<details class="plan-history60"><summary>'+tr('以往规划资料','Earlier plans')+'</summary><ul>'+planner60.plans.map(p=>'<li><strong>'+esc(p.title)+'</strong><p>'+esc([p.start,p.end,p.category,p.description].filter(Boolean).join(' · '))+' · '+tr(...(planStates60[p.status]||planStates60.planned))+'</p></li>').join('')+'</ul></details>':'')+
    '<dialog id="planEditor60" aria-labelledby="planEditorTitle60"></dialog></div>';
}
function planEditorForm60(kind,row){
  const field=(name,zh,en,control)=>'<label class="field"><span>'+tr(zh,en)+'</span>'+control+'</label>';
  const val=key=>esc(String(row[key]??''));
  const input=(key,zh,en,type='text',attrs='')=>field(key,zh,en,'<input name="'+key+'" type="'+type+'" value="'+val(key)+'" '+attrs+'>');
  const area=(key,zh,en)=>field(key,zh,en,'<textarea name="'+key+'" maxlength="8000">'+val(key)+'</textarea>');
  const select=(key,zh,en,options,required=false)=>field(key,zh,en,'<select name="'+key+'" '+(required?'required':'')+'>'+options.map(([id,text])=>'<option value="'+esc(id)+'" '+(row[key]===id?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select>');
  const labels=(dict)=>Object.entries(dict).map(([key,v])=>[key,tr(...v)]);
  const parents=(collection,optional)=>[...(optional?[['',tr('无','None')]]:[['',tr('请选择','Choose')]]),...planner60[collection].map(p=>[p.id,p.title])];
  let html=kind==='stages'?input('title','阶段名称','Stage name','text','required maxlength="160"'):
    input('title','名称','Name','text','required maxlength="160"');
  if(kind==='stages') {
    html+=input('start','开始日期','Start date','date','required')+input('end','结束日期','End date','date','required')+
      area('notes','备注（选填）','Notes (optional)');
  }else if(kind==='goals'){
    html+=select('stageId','所属阶段','Stage',parents('stages',false),true)+area('condition','完成标准','Completion criteria')+
      '<details class="plan-extra60"'+(planQuantified60(row)?' open':'')+'><summary>'+tr('量化进度设置','Progress settings')+'</summary><div class="plan-fields60">'+
      select('type','目标类型','Objective type',labels(planTypes60))+select('source','进度来源','Progress source',labels(planSources60))+input('target','目标值','Target','number','min="0.001" step="any" required')+input('value','手动进度','Manual progress','number','min="0" step="any"')+'</div></details>';
  }else {
    html+=input('date','日期','Date','date','required')+input('time','具体时间（选填）','Time (optional)','time')+input('zone','时区（如 Asia/Shanghai）','Time zone (e.g. Asia/Shanghai)','text','required')+input('category','事件类别','Category')+select('importance','重要程度','Importance',labels(planImportance60))+select('stageId','关联阶段','Stage',parents('stages',true))+area('notes','备注','Notes');
  }
  const deleteButton=row.id?'<button type="button" class="danger-button" data-plan-delete60>'+tr('删除','Delete')+'</button>':'';
  return '<h2 id="planEditorTitle60">'+tr(...planNames60[kind])+'</h2><form><div role="alert" tabindex="-1"></div><div class="plan-fields60'+(kind==='stages'?' plan-stage-fields60':'')+'">'+html+'</div>'+
    '<div class="plan-editor-footer60">'+deleteButton+'<div class="ui-even-actions"><button type="button" data-plan-close60>'+tr('取消','Cancel')+'</button><button type="submit" class="primary">'+tr('保存','Save')+'</button></div></div></form>';
}
async function reloadPlan60() {
  if(ctx.state.route==='home'){
    document.querySelector('#planEditor60[open]')?.close();
    await refreshPlannerHome60();
  }else{
    await preparePlanning60();
    if(ctx.state.route==='planning60')render();
  }
}
async function selectHomeEvent60(eventId){
  await put60('plannerPrefs',{...planner60.pref,id:'home',eventId},planner60.pref?.rev||0);
  await reloadPlan60();
}
function openPlanEditor60(kind,id,stageId=''){
  if(kind==='goals'&&!planner60.stages.length)return toast(tr('请先添加学习阶段。','Add a stage first.'));
  const presets={
    stages:{start:planLocalToday60(),status:'planned'},
    goals:{source:'manual',type:'milestone',target:1,value:0,stageId},
    events:{importance:'normal',zone:Intl.DateTimeFormat().resolvedOptions().timeZone,stageId}
  };
  const row=id?planner60[kind].find(row=>row.id===id):presets[kind];
  const dialog=document.getElementById('planEditor60');
  if(!row||!dialog)return;
  dialog.innerHTML=planEditorForm60(kind,row);
  showQichengDialog(dialog);
  const form=dialog.querySelector('form'), error=form.querySelector('[role="alert"]');
  const showError=e=>{error.textContent=e.message;error.focus();};
  form.querySelector('[data-plan-close60]').onclick=()=>dialog.close();
  if(kind==='goals'){
    const sync=()=>{form.elements.value.disabled=form.elements.source.value!=='manual';};
    form.elements.source.onchange=sync;sync();
  }
  form.onsubmit=async e=>{
    e.preventDefault();
    const button=form.querySelector('.primary');button.disabled=true;
    try{
      const item={...row,...Object.fromEntries(new FormData(form)),id:row.id||uid()};
      item.title=item.title.trim();if(!item.title)throw Error(tr('请填写名称。','Enter a name.'));
      if(item.start&&calendarDay60(item.end)<calendarDay60(item.start))throw Error(tr('截止日期必须在开始日期当天或之后。','The end date must be on or after the start.'));
      if(kind==='goals'){item.target=Number(item.target);item.value=Number(item.value)||0;if(item.source==='accuracy'&&item.target>100)throw Error(tr('正确率最高为 100%。','Accuracy cannot exceed 100%.'));}
      if(kind==='events'){countdown60(item);if(item.stageId)item.planId='';}
      if(row.legacy){
        delete item.legacy;
        await batch60([{collection:'events',record:item,expectedRev:0},{collection:'plannerPrefs',record:{...planner60.pref,id:'home',legacyConverted:true,eventId:planner60.pref?.eventId||item.id},expectedRev:planner60.pref?.rev||0}]);
      }else if(kind==='events'&&ctx.state.route==='home'&&!id){
        await batch60([{collection:'events',record:item,expectedRev:0},{collection:'plannerPrefs',record:{...planner60.pref,id:'home',eventId:item.id},expectedRev:planner60.pref?.rev||0}]);
      }else await put60(kind,item,row.rev||0);
      if(kind==='stages'&&!id)openStages60.set(item.id,true);
      if(kind==='goals')openStages60.set(item.stageId,true);
      await reloadPlan60();
    }catch(err){showError(err);}finally{button.disabled=false;}
  };
  const del=form.querySelector('[data-plan-delete60]');
  if(del)del.onclick=async()=>{
    try{
      const linked=kind==='stages'||kind==='goals'?await list60('tasks'):[];
      const activeTasks=linked.some(task=>!task.retiredOn&&(kind==='stages'?task.stageId===id:task.goalId===id));
      const deps=activeTasks||kind==='stages'&&(planner60.goals.some(g=>g.stageId===id)||planner60.events.some(e=>e.stageId===id));
      if(deps)throw Error(tr('请先调整关联的目标、任务或倒计时。','Reassign linked objectives, tasks or countdowns first.'));
      if(!await confirmAction(tr('删除','Delete')+' '+row.title,tr('此项目将从学习规划移除。已完成的学习记录会保留。','This item will be removed from your plan. Completed learning records will be retained.'),tr('删除','Delete'),{danger:true}))return;
      if(row.legacy)await put60('plannerPrefs',{...planner60.pref,id:'home',legacyConverted:true,eventId:planner60.pref?.eventId||''},planner60.pref?.rev||0);
      else await put60(kind,{...row,deleted:true},row.rev);await reloadPlan60();
    }catch(err){showError(err);}
  };
}
function bindPlanning60(){
  const panel=document.getElementById('planning60');if(!panel)return;
  for(const details of panel.querySelectorAll('[data-stage-disclosure60]'))details.ontoggle=()=>{
    if(details.isConnected)openStages60.set(details.dataset.stageDisclosure60,details.open);
  };
  for(const b of panel.querySelectorAll('[data-plan-edit60]'))b.onclick=()=>openPlanEditor60(b.dataset.planEdit60,b.dataset.id,b.dataset.planForStage60);
  for(const checkbox of panel.querySelectorAll('[data-goal-check60]'))checkbox.onchange=async()=>{
    const id=checkbox.dataset.goalCheck60;
    const checked=checkbox.checked;
    checkbox.disabled=true;
    try{
      await setPlanGoalChecked60(id,checked);
      await reloadPlan60();
      document.getElementById('planning60')?.querySelectorAll('[data-goal-check60]').forEach(next=>{
        if(next.dataset.goalCheck60===id)next.focus({preventScroll:true});
      });
    }catch(error){checkbox.checked=!checked;toast(error.message);}
    finally{checkbox.disabled=false;}
  };
  for(const b of panel.querySelectorAll('[data-plan-primary60]'))b.onclick=async()=>{try{await selectHomeEvent60(b.dataset.planPrimary60);}catch(e){toast(e.message);}};
}
let homeRefreshGeneration60=0;
async function refreshPlannerHome60(){
  const route=ctx.state.route;
  const stageCard=document.querySelector('[data-stage-overview60]');
  if(!stageCard?.isConnected)return;
  const generation=++homeRefreshGeneration60;
  const statusBoard=document.getElementById('homeRecentStatus60');
  const [,status]=await Promise.all([preparePlanning60(true),statusBoard?readHomeRecentStatus60().catch(()=>null):null]);
  if(generation!==homeRefreshGeneration60||!stageCard.isConnected||ctx.state.route!==route)return;
  bindStageHome60(stageCard);
  if(statusBoard?.isConnected&&status&&statusBoard.innerHTML!==status){
    const restoreFocus=statusBoard.contains(document.activeElement);
    statusBoard.innerHTML=status;
    const calendar=statusBoard.querySelector('[data-go3="calendar"]');
    calendar.onclick=()=>go3('calendar');
    if(restoreFocus)calendar.focus({preventScroll:true});
  }
  const root=document.getElementById('homeWorkbench60');
  if(!root?.isConnected)return;
  const temp=document.createElement('template');temp.innerHTML=planHome60();
  root.replaceChildren(...temp.content.firstElementChild.childNodes);
  root.querySelectorAll('[data-go3]').forEach(b=>b.onclick=async()=>{
    await go3(b.dataset.go3);
    const scope=document.querySelector('#trainingForm60 [name="scope"]');
    if(scope && b.hasAttribute('data-review-due60'))scope.value='due';
  });
  refreshBackupReminder60(root).catch(()=>{});
  const card=document.querySelector('.home-countdown');
  if(!card)return;
  const main=planMainEvent60();
  card.querySelector('h2').textContent=main?.title||tr('设置目标日期','Set a target date');
  card.querySelector('.home-countdown-value').innerHTML=main?planTimedLabel60(main):'<span>—</span>';
  card.querySelector('.hint').textContent=main?[main.date,main.time,main.zone].filter(Boolean).join(' · '):
    tr('添加倒计时，或选择已有的目标日期。','Add a countdown or choose an existing event.');
  const controls=card.querySelector('[data-home-event-controls60]');
  const events=planSortedEvents60().filter(event=>!countdown60(event).ended);
  const select=controls.querySelector('[data-home-event60]');
  const options='<option value="">'+tr('选择主倒计时','Choose main countdown')+'</option>'+
    events.map(e=>'<option value="'+esc(e.id)+'">'+esc(e.title+' · '+e.date)+'</option>').join('');
  if(select.dataset.eventOptions60!==options){
    select.innerHTML=options;
    select.dataset.eventOptions60=options;
  }
  select.value=main?.id||'';
  select.disabled=!events.length;
  const edit=card.querySelector('[data-home-edit-event60]');
  edit.hidden=!main;
  edit.onclick=main?()=>openPlanEditor60('events',main.id):null;
  const add=controls.querySelector('[data-home-add-event60]');
  add.onclick=()=>openPlanEditor60('events');
  select.onchange=async()=>{
    select.disabled=true;
    try{await selectHomeEvent60(select.value);}catch(e){select.value=main?.id||'';toast(e.message);}finally{select.disabled=false;}
  };
}
async function refreshBackupReminder60(root){
  const [device,link,file]=await Promise.all([storage.get('meta:device'),safetyRead60('link'),safetyRead60('download')]);
  const last=Math.max(Date.parse(link?.at)||0,file?.confirmed?(Date.parse(file.at)||0):0);
  const week=7*86400000;
  if(!root.isConnected||!(Date.parse(device?.lastSavedAt)>last)||Date.now()-last<week)return;
  try{if(Date.now()-Number(localStorage.getItem('qicheng-remind-backup60'))<week)return;}catch{}
  const note=document.createElement('div');note.className='actions ui-even-actions home-backup-reminder60';
  const label=document.createElement('span');label.className='hint';
  label.textContent=last?tr('近期修改还没有已确认的外部副本。','Recent edits have no confirmed external backup.'):tr('本机已有学习数据，可创建首份外部备份。','Create a first external backup of your saved work.');
  const backup=document.createElement('button');backup.textContent=tr('数据与存储','Data and storage');backup.onclick=()=>go3('safety60');
  const later=document.createElement('button');later.textContent=tr('一周后提醒','Remind me in a week');
  later.onclick=()=>{try{localStorage.setItem('qicheng-remind-backup60',String(Date.now()));}catch{}note.remove();};
  note.append(label,backup,later);root.append(note);
}
let planClockBound60=false;
function bindPlanClock60(){
  if(planClockBound60)return;planClockBound60=true;
  let day=planLocalToday60(), delayed;
  const tick=()=>{
    if(document.hidden)return;
    if(!['planning60','home','explore'].includes(ctx.state?.route))return;
    const today=planLocalToday60(),nextDay=day!==today;day=today;
    const displayed=document.querySelector('.home-countdown [data-plan-time60]');
    if((['home','explore'].includes(ctx.state.route)&&nextDay)||(ctx.state.route==='home'&&displayed&&!planMainEvent60()))refreshPlannerHome60().catch(e=>toast(e.message));
    const statusChanged=[...document.querySelectorAll('[data-event60]')].some(el=>{const event=planner60.events.find(e=>e.id===el.dataset.event60);return event&&String(countdown60(event).ended)!==el.dataset.ended60;});
    if(ctx.state.route==='planning60'&&!document.querySelector('#planEditor60[open]')&&(nextDay||statusChanged))reloadPlan60().catch(e=>toast(e.message));
    else document.querySelectorAll('[data-plan-time60]').forEach(el=>{const event=planner60.events.find(e=>e.id===el.dataset.planTime60);if(event)el.textContent=planCountdownText60(event);});
  };
  const refresh=()=>{if(!['home','explore','planning60'].includes(ctx.state?.route))return;
    clearTimeout(delayed);delayed=setTimeout(()=>{
      if(document.querySelector('#planEditor60[open]'))return;
      if(['home','explore'].includes(ctx.state.route))refreshPlannerHome60().catch(e=>toast(e.message));
      else if(ctx.state.route==='planning60')reloadPlan60().catch(e=>toast(e.message));
    },200);};
  const channel=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('qicheng-home-overview53'):null;
  channel?.unref?.();if(channel)channel.onmessage=refresh;
  window.addEventListener('qicheng-local-write',refresh);window.addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',tick);setInterval(tick,30000)?.unref?.();
}
export {planningNav60,refreshPlannerHome60,bindPlanClock60,preparePlanning60,planningPage60,bindPlanning60,planHome60,planCountdownText60,planMainEvent60,readMainPlanEvent60,stageOverview60,chooseOverviewStage60,showPlanStage60,setPlanGoalChecked60};
