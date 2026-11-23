const dayLength60 = 86400000;
function dateKeyInZone60(now, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const get = type => parts.find(part=>part.type===type).value;
  return get('year')+'-'+get('month')+'-'+get('day');
}
function calendarDay60(date) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) throw Error('请输入有效日期。');
  const value = Date.parse(date+'T00:00:00Z');
  if (!Number.isFinite(value) || new Date(value).toISOString().slice(0,10)!==date) throw Error('请输入有效日期。');
  return value / dayLength60;
}
function wallClock60(ms, zone) {
  const parts = new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(ms);
  const get = type => parts.find(p=>p.type===type).value;
  return get('year')+'-'+get('month')+'-'+get('day')+'T'+get('hour')+':'+get('minute');
}
function eventInstant60(event) {
  const wall=event.date+'T'+event.time, guess=Date.parse(wall+':00Z');
  if (!Number.isFinite(guess)) throw Error('请输入有效时间。');
  // Sample both sides of a time change. The first occurrence wins when a clock repeats.
  const offsets=new Set([-dayLength60,0,dayLength60].map(delta=>Date.parse(wallClock60(guess+delta,event.zone)+':00Z')-(guess+delta)));
  const matches=[...offsets].map(offset=>guess-offset).filter(ms=>wallClock60(ms,event.zone)===wall);
  if (!matches.length) throw Error('当地夏令时跳过了这个时间，请选择其他时间。');
  return Math.min(...matches);
}
function countdown60(event, now=Date.now()) {
  const days=calendarDay60(event.date)-calendarDay60(dateKeyInZone60(now,event.zone));
  const minutes=event.time?Math.ceil((eventInstant60(event)-now)/60000):null;
  return {days,minutes,ended:minutes===null?days<0:eventInstant60(event)<=now};
}
function planStageOrder60(a,b) {
  return a.start.localeCompare(b.start)||a.end.localeCompare(b.end);
}
function planStageWindow60(stages, day) {
  const active=stages.filter(stage=>stage.start<=day&&stage.end>=day);
  const next=active.length?null:stages.find(stage=>stage.start>day)||null;
  return {active,next};
}
function planQuantified60(goal) {
  return goal.source!=='manual'||Number(goal.target)!==1||!['milestone','custom'].includes(goal.type);
}
function goalMeasure60(goal, rows) {
  const unique = records => [...new Map(records.map(row=>[row.id,row])).values()];
  const linked = records => unique(records.filter(row=>!row.deleted && row.goalId===goal.id));
  const activities=linked(rows.activities);
  const total=activities.reduce((n,a)=>n+a.total,0);
  let value=Number(goal.value)||0;
  if(goal.source==='questions') value=total;
  if(goal.source==='accuracy') value=total?100*activities.reduce((n,a)=>n+a.correct,0)/total:0;
  if(goal.source==='tasks') value=rows.taskCount??linked(rows.tasks).filter(row=>row.done).length;
  if(goal.source==='focus') value=linked(rows.sessions).reduce((n,s)=>n+s.durationMs,0)/3600000;
  const reached=value>=goal.target;
  const complete=planQuantified60(goal)?reached:goal.checked??reached;
  return {value,percent:Math.max(0,Math.min(100,100*value/goal.target)),complete};
}
function validatePlanningRows60(records){
  const alive=(collection,id)=>id && records['v60:'+collection+':'+id] && !records['v60:'+collection+':'+id].deleted;
  for(const [key,r] of Object.entries(records)){
    const [prefix,kind]=key.split(':');
    if(prefix!=='v60'||r.deleted||!['plans','stages','goals','events'].includes(kind))continue;
    if(typeof r.title!=='string'||!r.title.trim()||r.title.length>160)throw Error('规划记录名称无效：'+key);
    if(kind==='plans'||kind==='stages'){
      if(calendarDay60(r.start)>calendarDay60(r.end)||!['active','planned','done','paused'].includes(r.status))throw Error('阶段起止日期或状态无效：'+key);
    }
    if(kind==='goals'&&(!Number.isFinite(r.target)||r.target<=0||!['manual','tasks','questions','accuracy','focus'].includes(r.source)||r.checked!==undefined&&typeof r.checked!=='boolean'))throw Error('阶段目标的数据无效：'+key);
    if(kind==='events'){
      if(!r.zone||typeof r.zone!=='string'||r.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time))throw Error('倒计时时间无效：'+key);
      countdown60(r);
    }
    if((r.planId&&!alive('plans',r.planId))||((kind==='goals'||r.stageId)&&!alive('stages',r.stageId)))throw Error('请同时保留引用的旧规划和学习阶段：'+key);
  }
}
export {validatePlanningRows60,dateKeyInZone60,calendarDay60,countdown60,planStageOrder60,planStageWindow60,planQuantified60,goalMeasure60};
