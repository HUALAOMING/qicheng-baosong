import { taskDate60 } from './task-model60.js';

function defaultFocus60() {
  return {id:'active',rev:0,mode:'pomodoro',phase:'focus',status:'ready',round:0,
    focusMs:25*60000,shortMs:5*60000,longMs:15*60000,longEvery:4,autoNext:false,
    sound:false,notify:false,taskId:'',goalId:'',sessionId:'',startedAt:null,anchor:null,bankedMs:0};
}
function durationFocus60(s) {
  if(s.phase==='short')return s.shortMs;
  if(s.phase==='long')return s.longMs;
  return s.mode==='stopwatch'?Infinity:s.focusMs;
}
function elapsedFocus60(s,now) {
  const delta=s.status==='running'?Math.max(0,now-s.anchor):0;
  return Math.min(durationFocus60(s),s.bankedMs+delta);
}
function clockFaultFocus60(s,now) {
  return s.status==='running' && (now<s.anchor-1000 || (s.mode==='stopwatch' && now-s.anchor>86400000));
}
function startPhaseFocus60(s,now,id) {
  if(s.status==='running')return s;
  return {...s,status:'running',anchor:now,sessionId:s.sessionId||id,startedAt:s.startedAt??now};
}
function pausePhaseFocus60(s,now) {
  if(s.status!=='running')return s;
  return {...s,status:'paused',anchor:null,bankedMs:elapsedFocus60(s,now)};
}
function finishPhaseFocus60(s,now,normal,nextId) {
  const elapsed=elapsedFocus60(s,now);
  const endedAt=normal && s.status==='running'?Math.min(now,s.anchor+durationFocus60(s)-s.bankedMs):now;
  const session=s.phase==='focus' && elapsed>0 && s.sessionId ? {
    id:s.sessionId,taskId:s.taskId,goalId:s.goalId,mode:s.mode,startedAt:s.startedAt,
    endedAt,date:taskDate60(s.startedAt),durationMs:elapsed,completed:normal || s.mode==='stopwatch'
  } : null;
  let round=s.round, phase='focus';
  if(s.mode==='pomodoro' && s.phase==='focus' && normal){
    round++;
    phase=round%s.longEvery===0?'long':'short';
  }
  let next={...s,phase,round,status:'ready',anchor:null,startedAt:null,sessionId:'',bankedMs:0};
  // A suspended browser cannot confirm progress through unattended future rounds.
  if(normal && s.mode==='pomodoro' && s.autoNext && now-endedAt<5000)
    next=startPhaseFocus60(next,now,nextId);
  return {next,session};
}
function legacyFocus60(previous,now,id) {
  const state=defaultFocus60();
  if(!previous)return state;
  if(!Number.isFinite(previous.durationMs)||previous.durationMs<1000||!Number.isFinite(previous.remainingMs)||
    typeof previous.running!=='boolean'||previous.running&&!Number.isFinite(previous.deadline))throw Error('旧计时进度格式有误，请先查看备份。');
  const remaining=previous.running?previous.deadline-now:previous.remainingMs;
  const elapsed=Math.max(0,Math.min(previous.durationMs,previous.durationMs-remaining));
  const active=previous.running || elapsed>0;
  return {...state,mode:'countdown',focusMs:previous.durationMs,status:previous.running?'running':active?'paused':'ready',
    startedAt:active?(previous.running?previous.deadline-previous.durationMs:now-elapsed):null,
    bankedMs:previous.running?0:elapsed,anchor:previous.running?previous.deadline-previous.durationMs:null,sessionId:active?id:''};
}
function validateFocusRows60(records) {
  for(const [key,row] of Object.entries(records)){
    const match=/^v60:(focusState|focusSessions):(.+)$/.exec(key);
    if(!match)continue;
    const fail=()=>{throw Error('专注数据无效或引用缺失：'+key);};
    if(!row || row.id!==match[2])fail();
    if(row.deleted)continue;
    if(!['pomodoro','countdown','stopwatch'].includes(row.mode))fail();
    if(row.taskId && !Object.hasOwn(records,'v60:tasks:'+row.taskId) || row.goalId && !Object.hasOwn(records,'v60:goals:'+row.goalId))fail();
    if(match[1]==='focusSessions'){
      if(!Number.isFinite(row.startedAt)||!Number.isFinite(row.endedAt)||row.endedAt<row.startedAt||!Number.isFinite(row.durationMs)||row.durationMs<=0||typeof row.completed!=='boolean'||!/^\d{4}-\d{2}-\d{2}$/.test(row.date))fail();
      continue;
    }
    if(row.id!=='active'||!['ready','running','paused'].includes(row.status)||!['focus','short','long'].includes(row.phase))fail();
    for(const field of ['focusMs','shortMs','longMs','longEvery'])if(!Number.isSafeInteger(row[field])||row[field]<1)fail();
    if(!Number.isInteger(row.round)||row.round<0 || !Number.isFinite(row.bankedMs)||row.bankedMs<0)fail();
    if(row.status==='running'?!Number.isFinite(row.anchor):row.anchor!==null)fail();
    if(row.status!=='ready'&&(!Number.isFinite(row.startedAt)||typeof row.sessionId!=='string'||!row.sessionId))fail();
  }
  return true;
}
export { validateFocusRows60 };
export { defaultFocus60, durationFocus60, elapsedFocus60, clockFaultFocus60, startPhaseFocus60, pausePhaseFocus60, finishPhaseFocus60, legacyFocus60 };

