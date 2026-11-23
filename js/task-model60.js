function taskDate60(time = Date.now()) {
  const d = new Date(time);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
function taskDay60(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
  const utc = new Date(date + 'T00:00:00Z');
  return Number.isFinite(+utc) && utc.toISOString().slice(0,10) === date ? +utc/86400000 : NaN;
}
function shiftTaskDate60(date, days) {
  return new Date((taskDay60(date)+days)*86400000).toISOString().slice(0,10);
}
function matchesTaskRule60(rule, date) {
  const day = taskDay60(date), start = taskDay60(rule.start);
  if (!Number.isFinite(day) || !Number.isFinite(start) || day < start) return false;
  const weekday = new Date(day*86400000).getUTCDay();
  switch (rule.type) {
    case 'once': return day===start;
    case 'daily': return true;
    case 'workdays': return weekday>=1 && weekday<=5;
    case 'weekly': return rule.days.includes(weekday);
    case 'interval': return (day-start)%rule.every===0;
    default: return false;
  }
}
function ruleAtTask60(task, date) {
  return (task.schedules || []).filter(entry=>entry.from<=date).at(-1);
}
function instanceTask60(task,date) {
  const rule=ruleAtTask60(task,date);
  if (!rule || !matchesTaskRule60(rule,date) || task.retiredOn && date>=task.retiredOn) return null;
  return {id:task.id+'_'+date,taskId:task.id,date,title:task.title,goalId:task.goalId||'',stageId:task.stageId||'',priority:task.priority||'normal',groupId:task.groupId||'',tagIds:task.tagIds||[],sort:task.sort||0,done:false};
}
function reviseTaskRule60(task, rule, today) {
  const schedules=(task?.schedules || []).slice();
  const previous=schedules.at(-1);
  if(previous && ['type','days','every','start'].every(k=>JSON.stringify(rule[k])===JSON.stringify(previous[k]))) return schedules;
  const from = previous ? today : rule.start;
  return [...schedules.filter(r=>r.from<from),{...rule,from}];
}
function rowsForTasks60(tasks,instances,from,to) {
  const rows=new Map();
  const first=taskDay60(from), last=taskDay60(to);
  if (!Number.isFinite(first)||!Number.isFinite(last)||last<first) return [];
  for(const task of tasks) {
    const rules=task.schedules||[];
    for(const [i,rule] of rules.entries()) {
      const low=Math.max(first,taskDay60(rule.start),taskDay60(rule.from));
      const high=Math.min(last,rules[i+1]?taskDay60(rules[i+1].from)-1:last,task.retiredOn?taskDay60(task.retiredOn)-1:last,rule.type==='once'?taskDay60(rule.start):last);
      for(let n=low;n<=high;n++) {
        const date=new Date(n*86400000).toISOString().slice(0,10);
        const instance=instanceTask60(task,date);
        if(instance)rows.set(instance.id,instance);
      }
    }
  }
  const retired=new Map(tasks.filter(t=>t.retiredOn).map(t=>[t.id,t.retiredOn]));
  for(const instance of instances) {
    if(instance.date<from || instance.date>to) continue;
    if(!instance.done && retired.has(instance.taskId) && retired.get(instance.taskId)<=instance.date)continue;
    const generated=rows.get(instance.id);
    rows.set(instance.id, instance.done || !generated ? instance : {...generated,rev:instance.rev,done:false,manual:instance.manual});
  }
  return [...rows.values()];
}
function validateTaskRows60(records) {
  const fail=key=>{throw Error('任务数据无效或引用缺失：'+key);};
  function present(collection,id){return !id || Object.hasOwn(records,'v60:'+collection+':'+id);}
  for(const [key,row] of Object.entries(records)){
    const match=/^v60:(tasks|taskInstances|taskGroups|taskTags):(.+)$/.exec(key);
    if(!match)continue;
    if(!row || row.id!==match[2])fail(key);
    if(row.deleted)continue;
    if(typeof row.title!=='string'||!row.title.trim())fail(key);
    if(match[1]==='taskGroups'||match[1]==='taskTags')continue;
    if(!present('taskGroups',row.groupId)||!present('goals',row.goalId)||!present('stages',row.stageId)||!Array.isArray(row.tagIds)||row.tagIds.some(id=>!present('taskTags',id)))fail(key);
    if(!['high','orange','normal','blue','low'].includes(row.priority))fail(key);
    if(match[1]==='taskInstances'){
      if(!present('tasks',row.taskId)||!row.taskId || row.id!==row.taskId+'_'+row.date || !Number.isFinite(taskDay60(row.date)) || typeof row.done!=='boolean')fail(key);
      continue;
    }
    if(row.retiredOn&&!Number.isFinite(taskDay60(row.retiredOn)))fail(key);
    if(!Array.isArray(row.schedules)||!row.schedules.length)fail(key);
    let previous='';
    for(const rule of row.schedules){
      if(!rule||!Number.isFinite(taskDay60(rule.from))||!Number.isFinite(taskDay60(rule.start))||rule.from<=previous || !['once','daily','weekly','workdays','interval'].includes(rule.type))fail(key);
      if(rule.type==='interval'&&(!Number.isInteger(rule.every)||rule.every<1||rule.every>366))fail(key);
      if(rule.type==='weekly'&&(!Array.isArray(rule.days)||!rule.days.length||rule.days.some(d=>!Number.isInteger(d)||d<0||d>6)))fail(key);
      previous=rule.from;
    }
  }
  return true;
}
export { validateTaskRows60 };
function countTaskRule60(rule,lo,hi) {
  const start=taskDay60(rule.start);
  lo=Math.max(lo,start);
  if(!(lo<=hi))return 0;
  if(rule.type==='once')return lo===start?1:0;
  if(rule.type==='interval')return Math.floor((hi-start)/rule.every)-Math.floor((lo-1-start)/rule.every);
  if(rule.type==='daily')return hi-lo+1;
  const allowed=new Set(rule.type==='workdays'?[1,2,3,4,5]:rule.days);
  const days=hi-lo+1,whole=Math.floor(days/7),first=new Date(lo*86400000).getUTCDay();
  let extra=0;
  for(let i=0;i<days%7;i++)if(allowed.has((first+i)%7))extra++;
  return whole*allowed.size+extra;
}
function stageTaskSummary60(tasks,instances,stageGoalIds,from,to,stageId='') {
  const goals=new Set(stageGoalIds),lo=taskDay60(from),hi=taskDay60(to),byId=new Map(tasks.map(task=>[task.id,task]));
  const result={total:0,done:0,important:[],doneByGoal:Object.create(null)};
  if(!Number.isFinite(lo)||!Number.isFinite(hi)||lo>hi)return result;
  const belongs=row=>goals.has(row.goalId)||!!stageId&&row.stageId===stageId;
  const pending=new Map();
  function adjust(title,amount){pending.set(title,(pending.get(title)||0)+amount);}
  for(const task of tasks){
    if(!belongs(task))continue;
    let count=0;
    const rules=task.schedules||[],end=task.retiredOn?Math.min(hi,taskDay60(task.retiredOn)-1):hi;
    for(const [i,rule] of rules.entries()){
      const last=rules[i+1]?Math.min(end,taskDay60(rules[i+1].from)-1):end;
      count+=countTaskRule60(rule,Math.max(lo,taskDay60(rule.from)),last);
    }
    result.total+=count;if(task.priority==='high')adjust(task.title,count);
  }
  const unique=new Map(instances.map(row=>[row.id,row]));
  for(const row of unique.values()){
    if(row.date<from||row.date>to)continue;
    const task=byId.get(row.taskId),generated=task&&instanceTask60(task,row.date);
    if(!row.done&&(generated || task?.retiredOn&&row.date>=task.retiredOn))continue;
    if(generated && belongs(generated)){
      result.total--;if(generated.priority==='high')adjust(generated.title,-1);
    }
    if(!belongs(row))continue;
    result.total++;
    if(row.done){
      result.done++;
      if(row.goalId)result.doneByGoal[row.goalId]=(result.doneByGoal[row.goalId]||0)+1;
    }else if(row.priority==='high')adjust(row.title,1);
  }
  result.important=[...pending.entries()].filter(([,count])=>count>0).map(([title])=>title);
  return result;
}
export { stageTaskSummary60 };
export { taskDate60, taskDay60, shiftTaskDate60, matchesTaskRule60, reviseTaskRule60, instanceTask60, rowsForTasks60 };



