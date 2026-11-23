import { list60, get60, put60, batch60 } from '../workbench-data60.js';
import { taskDate60, taskDay60, shiftTaskDate60, reviseTaskRule60, instanceTask60, rowsForTasks60 } from '../task-model60.js';
import { trainingCounts60 } from '../learning-metrics60.js';
import { storage } from '../storage.js';
import { ctx } from '../state.js';
import { confirmAction } from '../app.js';
import { esc, icon3, tr, uid } from '../utils/helpers.js';

let taskCache60={}, taskFilters60={view:'today',date:'',group:'',tag:'',sort:'custom',status:'',priority:'',page:0}, editTaskId60='', editTaskRow60='', tasksDayTimer60, taskFeedback60='';
const taskViews60=[['today','所选日期','Selected date'],['upcoming','起始日起 7 天','7 days from date'],['all','全部日期','All dates']];
const taskRules60=[['once','一次','Once'],['daily','每日','Daily'],['weekly','指定星期','Weekdays selected'],['workdays','工作日','Mon–Fri'],['interval','每隔若干天','Every N days']];
const taskPriorities60=[['high','最高','Highest'],['orange','高','High'],['normal','普通','Normal'],['blue','较低','Below normal'],['low','低','Low']];
const taskWeekdays60=['日','一','二','三','四','五','六'];
function taskOptions60(rows,value,blank) {
  const options=rows.map(([key,zh,en])=>'<option value="'+esc(key)+'"'+(key===value?' selected':'')+'>'+esc(en?tr(zh,en):zh)+'</option>').join('');
  return (blank?'<option value="">'+esc(blank)+'</option>':'')+options;
}
function taskField60(title,field){return '<label class="field"><span>'+title+'</span>'+field+'</label>';}
async function plannedTasks60(from,to) {
  const [tasks,instances]=await Promise.all([list60('tasks'),list60('taskInstances')]);
  return rowsForTasks60(tasks,instances,from,to);
}
async function todayTasks60(date=taskDate60()) {
  const tasks=await list60('tasks');
  const instances=await loadInstancesByDate60(tasks,date,1);
  await updateTrainingTasks60(tasks,instances,date);
  const active=rowsForTasks60(tasks,instances,date,date),done=active.filter(row=>row.done).length;
  return {rows:active,done,open:active.length-done};
}
async function loadInstancesByDate60(tasks,date,days) {
  const keys=[];
  for(const task of tasks)for(let i=0;i<days;i++)keys.push('v60:taskInstances:'+task.id+'_'+shiftTaskDate60(date,i));
  const result=[];
  for(let i=0;i<keys.length;i+=500){
    const rows=await storage.readMany(keys.slice(i,i+500));result.push(...rows.filter(r=>r&&!r.deleted));
  }
  return result;
}
async function updateTrainingTasks60(tasks,instances,date) {
  const cache=new Map(),byId=new Map(instances.map(x=>[x.id,x]));
  for(const task of tasks) {
    const row=instanceTask60(task,date);
    if(!row || !(task.questionTarget>0) || byId.get(row.id)?.manual || byId.get(row.id)?.done)continue;
    const subject=task.subject||'';
    if(!cache.has(subject))cache.set(subject,await trainingCounts60({from:date,to:date,subject}));
    if(cache.get(subject).total<task.questionTarget) continue;
    const result={...row,done:true,completedAt:Date.now(),manual:false,source:'training'};
    let saved;
    try{saved=await put60('taskInstances',result,byId.get(row.id)?.rev||0);}
    catch(error){
      saved=await get60('taskInstances',row.id);
      if(!saved || !saved.done&&!saved.manual)throw error;
    }
    byId.set(row.id,saved);instances.push(saved);
  }
}
async function prepareTasks60() {
  const [tasks,groups,tags,goals,stages]=await Promise.all(['tasks','taskGroups','taskTags','goals','stages'].map(key=>list60(key)));
  const date=taskFilters60.date || taskDate60(),days=taskFilters60.view==='today'?1:taskFilters60.view==='upcoming'?7:0;
  const instances=days?await loadInstancesByDate60(tasks,date,days):await list60('taskInstances');
  if(date<=taskDate60())await updateTrainingTasks60(tasks,instances,date);
  const sessions=editTaskId60?await list60('focusSessions'):[];
  taskCache60={tasks,instances,groups,tags,goals,stages,sessions,date};
}
function visibleTaskRows60() {
  const {tasks=[],instances=[],groups=[]}=taskCache60;
  const {view,group,tag,sort,status,priority}=taskFilters60, anchor=taskFilters60.date || taskDate60();
  let rows=[];
  if(view==='today' || view==='upcoming') rows=rowsForTasks60(tasks,instances,anchor,view==='today'?anchor:shiftTaskDate60(anchor,6));
  else {
    // Each series contributes one next occurrence. Historical checkmarks stay addressable on their own date.
    const retired=new Map(tasks.filter(t=>t.retiredOn).map(t=>[t.id,t.retiredOn]));
    const dated=new Map(instances.filter(i=>i.done||!retired.has(i.taskId)||i.date<retired.get(i.taskId)).map(i=>[i.id,i]));
    for(const task of tasks.filter(t=>!t.retiredOn)) {
      const rule=task.schedules?.at(-1);
      if(!rule) continue;
      const start=rule.type==='once'?rule.start:rule.start>anchor?rule.start:anchor;
      const horizon=rule.type==='interval'?rule.every:7;
      for(let n=0;n<=horizon;n++) {
        const row=instanceTask60(task,shiftTaskDate60(start,n));
        if(!row)continue;
        const existing=dated.get(row.id);
        dated.set(row.id,existing?.done?existing:{...row,...existing});
        break;
      }
    }
    rows=[...dated.values()];
  }
  const rank={high:0,orange:1,normal:2,blue:3,low:4};
  const orderByTask=new Map(tasks.map(task=>[task.id,task.sort]));
  const groupNames=new Map(groups.map(group=>[group.id,group.title]));
  function compare(a,b){
    if(sort==='priority')return rank[a.priority]-rank[b.priority];
    if(sort==='date')return a.date.localeCompare(b.date);
    if(sort==='group')return (groupNames.get(a.groupId)||'').localeCompare(groupNames.get(b.groupId)||'');
    return (orderByTask.get(a.taskId)??a.sort)-(orderByTask.get(b.taskId)??b.sort);
  }
  return rows.filter(r=>(!status || r.done===(status==='done')) && (!priority || r.priority===priority) && (!group || r.groupId===group) && (!tag || r.tagIds?.includes(tag))).sort((a,b)=>
    Number(a.done)-Number(b.done) || compare(a,b) || a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}
function taskAssignment60(name,value){
  const {goals=[],stages=[]}=taskCache60;
  const options=[...stages.map(s=>['stage:'+s.id,s.title]),...goals.map(g=>[g.id,[stages.find(s=>s.id===g.stageId)?.title,g.title].filter(Boolean).join(' / ')])];
  return '<select name="'+name+'">'+taskOptions60(options,value,tr('未关联','Unlinked'))+'</select>';
}
function editorTask60(task) {
  const {groups=[],tags=[]}=taskCache60, rule=task.schedules.at(-1);
  const group=groups.find(g=>g.id===task.groupId)?.title || '';
  const labels=(task.tagIds||[]).map(id=>tags.find(t=>t.id===id)?.title).filter(Boolean).join('，');
  const input=(name,value,attrs='')=>'<input name="'+name+'" value="'+esc(value)+'" '+attrs+'>';
  const field=(zh,en,markup)=>taskField60(tr(zh,en),markup);
  return '<form class="task-editor60" data-task-editor60="'+esc(task.id)+'"><h3>'+tr('任务详情','Task details')+'</h3><div class="task-fields60">'+
    field('任务','Task',input('title',task.title,'required maxlength="240"'))+
    field('截止日期／周期起点','Due date / first occurrence',input('date',rule.start,'type="date" required'))+
    field('重复','Repeat','<select name="rule">'+taskOptions60(taskRules60,rule.type)+'</select>')+
    '<fieldset data-days60><legend>'+tr('每周重复','Repeat on')+'</legend>'+taskWeekdays60.map((day,i)=>'<label><input type="checkbox" name="weekday" value="'+i+'"'+(rule.days?.includes(i)?' checked':'')+'>'+tr('周'+day,['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][i])+'</label>').join('')+'</fieldset>'+
    '<div data-interval60>'+field('间隔天数','Repeat every (days)',input('every',rule.every||1,'type="number" min="1" max="366" required'))+'</div>'+
    field('优先级','Priority','<select name="priority">'+taskOptions60(taskPriorities60,task.priority)+'</select>')+
    field('分组','Group',input('group',group,'list="task-groups60" maxlength="80"'))+
    field('标签（逗号分隔）','Labels (comma-separated)',input('tags',labels,'maxlength="480"'))+
    field('预计用时（分钟）','Estimated minutes',input('estimate',task.estimate||'','type="number" min="1" max="10080"'))+
    field('学习阶段或目标','Stage or objective',taskAssignment60('goalId',task.goalId||(task.stageId?'stage:'+task.stageId:'')))+
    field('备注','Notes','<textarea name="notes" maxlength="12000">'+esc(task.notes)+'</textarea>')+'</div>'+
    '<details'+(task.questionTarget?' open':'')+'><summary>'+tr('按真实答题量完成','Complete using submitted answers')+'</summary><p>'+tr('填写题数即允许应用根据该任务当日的交卷记录勾选。保留手动勾选和撤销。','Enter a target to allow submitted answers on the occurrence date to complete this task. You can override the checkmark.')+'</p><div class="task-fields60">'+
    field('答题目标（题）','Question target',input('questionTarget',task.questionTarget||'','type="number" min="1" max="10000"'))+
    field('学科','Subject','<select name="subject">'+taskOptions60([['english','英语','English'],['chinese','语文','Chinese'],['math','数学','Math']],task.subject,tr('全部学科','Any subject'))+'</select>')+'</div></details>'+
    '<p class="hint">'+tr('该任务累计专注','Total focus on this task')+' · '+Math.floor(taskCache60.sessions.filter(s=>s.taskId===task.id).reduce((n,s)=>n+s.durationMs,0)/60000)+' '+tr('分钟','min')+'</p>'+
    '<div class="task-editor-actions60"><button class="primary" type="submit">'+tr('保存任务','Save task')+'</button><button type="button" data-task-close60>'+tr('取消','Cancel')+'</button><button type="button" class="danger-button" data-task-remove60>'+tr('删除任务','Delete task')+'</button></div></form>';
}
function taskComposer60(groups,tags,date) {
  const field=(zh,en,markup)=>taskField60(tr(zh,en),markup);
  return '<form class="task-quick60"><div class="task-add-line60">'+field('任务名称','Task name','<input name="title" maxlength="240" required autocomplete="off">')+
    '<button class="primary" type="submit">'+tr('添加任务','Add task')+'</button></div>'+
    '<details class="task-disclosure60"><summary>'+tr('日期、分组、标签与关联','Date, group, labels and links')+'</summary>'+
    '<div class="task-fields60">'+field('截止日期','Due date','<input name="date" type="date" required value="'+esc(date)+'">')+
    field('分组','Group','<input name="group" list="task-groups60" maxlength="80">')+
    field('标签（逗号分隔）','Labels (comma-separated)','<input name="tags" list="task-tags60" maxlength="480">')+
    field('优先级','Priority','<select name="priority">'+taskOptions60(taskPriorities60,'normal')+'</select>')+
    field('学习阶段或目标','Stage or objective',taskAssignment60('goalId',''))+'</div></details>'+
    '<datalist id="task-groups60">'+groups.map(g=>'<option value="'+esc(g.title)+'"></option>').join('')+'</datalist>'+
    '<datalist id="task-tags60">'+tags.map(t=>'<option value="'+esc(t.title)+'"></option>').join('')+'</datalist></form>';
}
function taskFilterMarkup60(groups,tags,date) {
  const select=(key,title,options)=>taskField60(title,'<select data-task-filter60="'+key+'">'+options+'</select>');
  return '<div class="task-filter-panel60">'+
    '<div class="task-filters60">'+taskField60(tr('任务日期','Task date'),'<input type="date" data-task-filter60="date" value="'+esc(date)+'">')+
    select('group',tr('分组','Group'),taskOptions60(groups.map(g=>[g.id,g.title]),taskFilters60.group,tr('全部分组','All groups')))+
    select('tag',tr('标签','Label'),taskOptions60(tags.map(t=>[t.id,t.title]),taskFilters60.tag,tr('全部标签','All labels')))+
    select('sort',tr('排序','Sort'),taskOptions60([['custom','手动顺序','Manual'],['date','截止日期','Due date'],['priority','优先级','Priority'],['group','分组','Group']],taskFilters60.sort))+'</div>'+
    '<details class="task-disclosure60" data-task-extra-filters60'+(taskFilters60.view!=='today'||taskFilters60.status||taskFilters60.priority?' open':'')+'><summary>'+tr('范围、状态与优先级','Range, status and priority')+'</summary><div class="task-filters60">'+
    select('view',tr('日期范围','Date range'),taskOptions60(taskViews60,taskFilters60.view))+
    select('status',tr('完成状态','Completion'),taskOptions60([['open','未完成','Open'],['done','已完成','Completed']],taskFilters60.status,tr('全部状态','All statuses')))+
    select('priority',tr('优先级','Priority'),taskOptions60(taskPriorities60,taskFilters60.priority,tr('全部优先级','All priorities')))+
    '</div></details></div>';
}
function tasksPage60() {
  const {tasks=[],groups=[],tags=[],goals=[],stages=[]}=taskCache60, rows=visibleTaskRows60(), size=40;
  const pages=Math.max(1,Math.ceil(rows.length/size));
  taskFilters60.page=Math.min(taskFilters60.page,pages-1);
  const slice=rows.slice(taskFilters60.page*size,(taskFilters60.page+1)*size);
  const editing=tasks.find(t=>t.id===editTaskId60&&!t.retiredOn);
  const date=taskFilters60.date||taskDate60();
  const title=taskFilters60.view==='today'&&date===taskDate60()?tr('今日任务','Today’s tasks'):tr('任务清单','Task list');
  return '<section class="work-tasks60" id="tasks60"><h1>'+tr('每日任务','Daily tasks')+'</h1>'+
    '<p data-task-error60 role="alert" tabindex="-1"></p>'+taskComposer60(groups,tags,date)+
    '<div class="task-list-heading60"><h2>'+title+'</h2><p role="status">'+
    rows.filter(r=>r.done).length+' / '+rows.length+' '+tr('已完成','completed')+'</p></div>'+
    taskFilterMarkup60(groups,tags,date)+'<p class="task-feedback60" role="status">'+esc(taskFeedback60)+'</p>'+
    '<ul class="task-list60">'+slice.map(row=>{
      const task=tasks.find(t=>t.id===row.taskId),group=groups.find(g=>g.id===row.groupId),priority=taskPriorities60.find(p=>p[0]===row.priority);
      const assignment=goals.find(g=>g.id===row.goalId)?.title||stages.find(s=>s.id===row.stageId)?.title;
      const labels=tags.filter(t=>row.tagIds?.includes(t.id));
      const badges=[group?.title,assignment,priority&&tr(priority[1],priority[2])].filter(Boolean);
      const editable=task&&!task.retiredOn,expanded=editing?.id===task?.id&&editTaskRow60===row.id;
      const title=editable?'<button type="button" class="task-title60" data-task-edit60 aria-expanded="'+!!expanded+'"><span>'+esc(row.title)+'</span>'+icon3('chevron')+'</button>':'<span>'+esc(row.title)+'</span>';
      const canReorder=taskFilters60.sort==='custom'&&rows.some(item=>item.taskId!==row.taskId&&item.done===row.done&&tasks.some(candidate=>candidate.id===item.taskId&&!candidate.retiredOn));
      return '<li data-task-row60="'+esc(row.id)+'" data-task-priority60="'+esc(row.priority)+'" class="'+(row.done?'task-done60':'')+'">'+
      '<div class="task-card-content60"><div class="task-card-title60"><label class="task-check60"><input type="checkbox" data-task-check60 aria-label="'+esc(tr('完成','Complete')+' '+row.title)+'"'+(row.done?' checked':'')+'></label>'+title+'</div>'+
      '<div class="task-card-meta60"><time datetime="'+esc(row.date)+'">'+esc(row.date)+'</time><small>'+esc(badges.join(' · '))+'</small>'+labels.map(tag=>'<span class="task-tag60">#'+esc(tag.title)+'</span>').join('')+'</div></div>'+
      (editable?'<div class="task-actions60"><button type="button" data-task-focus60>'+tr('开始专注','Focus')+'</button>'+(canReorder?'<div class="task-order60" role="group" aria-label="'+tr('调整任务顺序','Reorder task')+'"><button type="button" data-task-move60="-1" aria-label="'+tr('上移任务','Move task up')+'">↑</button><button type="button" data-task-move60="1" aria-label="'+tr('下移任务','Move task down')+'">↓</button></div>':'')+'</div>':'')+
      (expanded?editorTask60(task):'')+'</li>';
    }).join('')+'</ul>'+(rows.length?'':'<p class="hint">'+tr('此视图中暂无任务。','No tasks in this view.')+'</p>')+
    (pages>1?'<div class="actions"><button data-task-page60="-1"'+(!taskFilters60.page?' disabled':'')+'>'+tr('上一页','Previous')+'</button><span>'+(taskFilters60.page+1)+' / '+pages+'</span><button data-task-page60="1"'+(taskFilters60.page===pages-1?' disabled':'')+'>'+tr('下一页','Next')+'</button></div>':'')+'</section>';
}
function copyTaskDraft60(from,to) {
  if(!from||!to)return;
  const previousControls=[...from.elements].filter(control=>control.name);
  const nextControls=[...to.elements].filter(control=>control.name);
  previousControls.forEach((control,index)=>{
    const next=nextControls[index];
    if(next?.name!==control.name)return;
    if(control.type==='checkbox')next.checked=control.checked;
    else if(control.tagName==='SELECT'){
      if([...next.options].some(option=>option.value===control.value))next.value=control.value;
    }else if(control.value!==control.defaultValue)next.value=control.value;
  });
}
function redrawTasks60(root,{resetQuick=false}={}) {
  if(!root.isConnected)return;
  const quick=root.querySelector('.task-quick60');
  const editor=root.querySelector('[data-task-editor60]');
  const quickOpen=quick.querySelector('details').open;
  const filtersOpen=root.querySelector('[data-task-extra-filters60]').open;
  const active=document.activeElement, field=active?.dataset.taskFilter60;
  const row=active?.closest('[data-task-row60]')?.dataset.taskRow60;
  const activeControl=active?.matches('[data-task-check60]')?'[data-task-check60]':'[data-task-edit60]';
  root.outerHTML=tasksPage60();
  const next=document.querySelector('#tasks60'), nextQuick=next.querySelector('.task-quick60');
  if(!resetQuick)copyTaskDraft60(quick,nextQuick);
  const nextEditor=next.querySelector('[data-task-editor60]');
  if(editor&&nextEditor?.dataset.taskEditor60===editor.dataset.taskEditor60){
    copyTaskDraft60(editor,nextEditor);
    nextEditor.querySelector('details').open=editor.querySelector('details').open;
  }
  nextQuick.querySelector('details').open=quickOpen;
  if(filtersOpen)next.querySelector('[data-task-extra-filters60]').open=true;
  bindTasks60();
  const focus=resetQuick?nextQuick.elements.title:field?
    next.querySelector('[data-task-filter60="'+field+'"]'):row?
    [...next.querySelectorAll('[data-task-row60]')].find(node=>node.dataset.taskRow60===row)?.querySelector(activeControl)||nextQuick.elements.title:null;
  focus?.focus({preventScroll:true});
}
async function refreshTasksPage60(root,options) {
  await prepareTasks60();
  redrawTasks60(root,options);
}
function bindTasks60() {
  const root=document.querySelector('#tasks60');
  if(!root) return;
  const attempt=async fn=>{
    if(root.dataset.busy)return;
    root.dataset.busy='1';
    try {await fn();}catch(error){const area=root.querySelector('[role=alert]');area.textContent=error.message;area.focus();}
    finally {delete root.dataset.busy;}
  };
  const redraw=()=>redrawTasks60(root);
  const today=taskDate60();
  clearTimeout(tasksDayTimer60);
  const midnight=new Date();midnight.setHours(24,0,0,50);
  tasksDayTimer60=setTimeout(()=>{if(root.isConnected&&!editTaskId60&&!root.querySelector('[name=title]')?.value)attempt(()=>refreshTasksPage60(root));},Math.max(250,+midnight-Date.now()));
  tasksDayTimer60.unref?.();
  root.querySelectorAll('[data-task-filter60]').forEach(input=>input.onchange=()=>{
    taskFilters60[input.dataset.taskFilter60]=input.value;taskFilters60.page=0;taskFeedback60='';
    attempt(()=>refreshTasksPage60(root));
  });
  root.querySelectorAll('[data-task-page60]').forEach(b=>b.onclick=()=>{taskFilters60.page+=Number(b.dataset.taskPage60);redraw();});
  const quick=root.querySelector('.task-quick60');
  if(quick)quick.onsubmit=e=>{e.preventDefault();attempt(async()=>{
    const task=await saveTaskForm60(quick,null,today);
    const date=task.schedules[0].start;
    Object.assign(taskFilters60,{date:date===today?'':date,view:'today',status:'',group:'',tag:'',priority:'',page:0});
    taskFeedback60=tr('任务已添加','Task added');
    await refreshTasksPage60(root,{resetQuick:true});
  });};
  const rows=visibleTaskRows60();
  for(const element of root.querySelectorAll('[data-task-row60]')){
    const row=rows.find(r=>r.id===element.dataset.taskRow60);
    const check=element.querySelector('[data-task-check60]');
    check.onchange=()=>{const next=check.checked;check.checked=!!row.done;attempt(async()=>{
      await put60('taskInstances',{...row,done:next,manual:true,source:'manual',completedAt:next?Date.now():null},row.rev||0);
      taskFeedback60=next?tr('已完成任务','Task completed'):tr('任务已重新打开','Task reopened');
      await refreshTasksPage60(root);
    });};
    const edit=element.querySelector('[data-task-edit60]');if(!edit)continue;
    edit.onclick=()=>attempt(async()=>{editTaskId60=editTaskRow60===row.id?'':row.taskId;editTaskRow60=editTaskId60?row.id:'';await refreshTasksPage60(root);});
    element.querySelector('[data-task-focus60]').onclick=()=>{ctx.focusTaskSelection60=row.taskId;globalThis.window.ResumeStudio.go3('focus60');};
    const distinct=[...new Set(rows.filter(item=>item.done===row.done).map(r=>r.taskId))]
      .map(id=>taskCache60.tasks.find(t=>t.id===id&&!t.retiredOn)).filter(Boolean);
    const index=distinct.findIndex(t=>t.id===row.taskId);
    for(const b of element.querySelectorAll('[data-task-move60]')){
      const current=distinct[index],other=distinct[index+Number(b.dataset.taskMove60)];b.disabled=!other;
      b.onclick=()=>attempt(async()=>{
        const nextOrder=distinct.slice();nextOrder.splice(index,1);nextOrder.splice(index+Number(b.dataset.taskMove60),0,current);
        const i=nextOrder.indexOf(current),prev=nextOrder[i-1],next=nextOrder[i+1];
        const value=prev&&next?(prev.sort+next.sort)/2:prev?prev.sort+1024:next.sort-1024;
        if(!Number.isFinite(value)||value===prev?.sort||value===next?.sort){
          await batch60(nextOrder.map((task,i)=>({collection:'tasks',record:{...task,sort:i*1024},expectedRev:task.rev})));
        }else await put60('tasks',{...current,sort:value},current.rev);
        await refreshTasksPage60(root);
      });
    }
  }
  const form=root.querySelector('[data-task-editor60]');if(!form)return;
  const task=taskCache60.tasks.find(t=>t.id===editTaskId60);
  const showRule=()=>{form.querySelector('[data-days60]').hidden=form.elements.rule.value!=='weekly';form.querySelector('[data-interval60]').hidden=form.elements.rule.value!=='interval';};
  form.elements.rule.onchange=showRule;showRule();
  form.querySelector('[data-task-close60]').onclick=()=>{editTaskId60='';editTaskRow60='';redraw();};
  form.querySelector('[data-task-remove60]').onclick=()=>attempt(async()=>{
    if(!await confirmAction(tr('删除任务','Delete task'),
      tr('将移除「'+task.title+'」和未来的重复安排。已完成记录及专注记录会保留。',
        'Remove “'+task.title+'” and future occurrences. Completed entries and focus records will remain.'),
      tr('删除任务','Delete task'),{danger:true}))return;
    await put60('tasks',{...task,retiredOn:today},task.rev);
    editTaskId60='';editTaskRow60='';taskFeedback60=tr('任务已删除','Task deleted');
    await refreshTasksPage60(root);
  });
  form.onsubmit=e=>{e.preventDefault();attempt(async()=>{
    await saveTaskForm60(form,task,today);editTaskId60='';editTaskRow60='';taskFeedback60=tr('任务已保存','Task saved');
    await refreshTasksPage60(root);
  });};
}
async function saveTaskForm60(form,task,today){
    const data=new FormData(form),s=name=>String(data.get(name)||'').trim();
    const title=s('title'),type=s('rule')||'once',days=data.getAll('weekday').map(Number);
    if(!title || !Number.isFinite(taskDay60(s('date'))) || type==='weekly'&&!days.length)throw Error(tr('请填写任务名称、日期和重复星期。','Check the title, date, and selected weekdays.'));
    const updates=[];
    function category(collection,known,value){
      if(!value)return '';
      const found=known.find(x=>x.title===value);
      if(found)return found.id;
      const record={id:uid(),title:value};updates.push({collection,record,expectedRev:0});return record.id;
    }
    const groupId=category('taskGroups',taskCache60.groups,s('group'));
    const tagIds=[...new Set(s('tags').split(/[,，]/).map(t=>t.trim()).filter(Boolean))].map(t=>category('taskTags',taskCache60.tags,t));
    const schedules=reviseTaskRule60(task,{type,start:s('date'),days,every:Number(s('every'))||1},today);
    const selection=s('goalId'), stageId=selection.startsWith('stage:')?selection.slice(6):'';
    const record={id:uid(),createdOn:today,sort:Date.now(),...task,title,groupId,tagIds,notes:s('notes'),priority:s('priority'),
      goalId:stageId?'':selection,stageId,estimate:Number(s('estimate')),questionTarget:Number(s('questionTarget')),subject:s('subject'),schedules};
    updates.push({collection:'tasks',record,expectedRev:task?.rev||0});
    await batch60(updates);
    return record;
}
export { tasksPage60, bindTasks60, prepareTasks60, todayTasks60, plannedTasks60 };




