import test from 'node:test';
import assert from 'node:assert/strict';
import {instanceTask60,reviseTaskRule60,rowsForTasks60,matchesTaskRule60,validateTaskRows60,stageTaskSummary60} from '../js/task-model60.js';
import {defaultFocus60,startPhaseFocus60,pausePhaseFocus60,finishPhaseFocus60,elapsedFocus60,legacyFocus60,clockFaultFocus60,validateFocusRows60} from '../js/focus-model60.js';

test('hundred-year stage counts are independent of day enumeration, history overrides current goal and retirement',()=>{
  const from='2000-01-01',to='2099-12-31',days=36525;
  const schedule={type:'daily',days:[],every:1,start:from,from};
  const templates=Array.from({length:1000},(_,i)=>({id:'t'+i,title:'历史'+i,goalId:'new',priority:'high',schedules:[schedule]}));
  const first=instanceTask60(templates[0],from);
  const moved={...first,done:true,goalId:'old'};
  let stats=stageTaskSummary60(templates,[moved,moved],['new'],from,to);
  assert.equal(stats.total,days*1000-1);assert.equal(stats.done,0);assert.equal(stats.important.length,1000);
  stats=stageTaskSummary60(templates,[moved],['old'],from,to);assert.equal(stats.total,1);assert.equal(stats.doneByGoal.old,1);
  const revised=[{...templates[0],retiredOn:'2000-02-01',schedules:[{...schedule,type:'weekly',days:[1,3,5]}]}];
  const done={...instanceTask60(revised[0],'2000-01-03'),done:true};
  const list=rowsForTasks60(revised,[done],from,'2000-05-01');
  stats=stageTaskSummary60(revised,[done],['new'],from,'2000-05-01');
  assert.equal(stats.total,list.length);assert.equal(stats.done,1);assert.equal(stats.important.length,1);
});
const date='2026-11-20', daily={type:'daily',start:date,days:[],every:1};
const task={id:'t',title:'测试',priority:'normal',groupId:'',tagIds:[],goalId:'',schedules:reviseTaskRule60(null,daily,date)};
test('recurring occurrences use calendar dates, retain their original history and avoid duplicate rows',()=>{
  const checked={...instanceTask60(task,date),done:true,rev:1};
  const tomorrow='2026-11-21', task2={...task,title:'修订',schedules:reviseTaskRule60(task,{...daily,type:'weekly',days:[6]},tomorrow)};
  const all=rowsForTasks60([task2],[checked],date,'2026-11-23');
  assert.deepEqual(all.map(x=>[x.id,x.title,x.done]),[['t_2026-11-20','测试',true],['t_2026-11-21','修订',false]]);
  assert.equal(matchesTaskRule60({...daily,type:'workdays'},date),true);
  assert.equal(matchesTaskRule60({...daily,type:'workdays'},tomorrow),false);
  assert.equal(matchesTaskRule60({...daily,type:'interval',every:3},'2026-11-23'),true);
  assert.deepEqual(rowsForTasks60([{...task2,retiredOn:tomorrow}],[checked],date,'2026-11-25'),[checked]);
  assert.equal(validateTaskRows60({'v60:tasks:t':task,'v60:taskInstances:t_2026-11-20':checked}),true);
  assert.throws(()=>validateTaskRows60({'v60:taskInstances:t_2026-11-20':checked}));
});
test('focus accumulates wall-time deltas, excludes pauses and records actual early-stop time',()=>{
  const start=startPhaseFocus60({...defaultFocus60(),mode:'stopwatch',taskId:'t',goalId:'g'},1000,'s');
  const paused=pausePhaseFocus60(start,3000);
  assert.equal(elapsedFocus60(paused,503000),2000);
  const resumed=startPhaseFocus60(paused,503000,'other');
  const {session,next}=finishPhaseFocus60(resumed,504000,false,'next');
  assert.equal(session.durationMs,3000);assert.equal(session.id,'s');assert.equal(session.goalId,'g');assert.equal(next.status,'ready');
  assert.ok(clockFaultFocus60(resumed,10));assert.ok(clockFaultFocus60(resumed,503000+86400001));
  assert.equal(validateFocusRows60({'v60:focusSessions:s':session,'v60:focusState:active':next,'v60:tasks:t':{},'v60:goals:g':{}}),true);
  const short=startPhaseFocus60({...defaultFocus60(),mode:'countdown'},1000,'s');
  assert.equal(finishPhaseFocus60(short,3000,false,'n').session.completed,false);
});
test('countdown caps at deadline, break time never enters study records, auto-next skips asleep gaps',()=>{
  const s=startPhaseFocus60({...defaultFocus60(),focusMs:10000,longEvery:2,round:1,autoNext:true},1000,'s');
  const {next,session}=finishPhaseFocus60(s,11022,true,'next');
  assert.equal(session.durationMs,10000);assert.equal(session.endedAt,11000);assert.equal(next.phase,'long');assert.equal(next.status,'running');
  const breakEnd=finishPhaseFocus60(next,11022+s.longMs,true,'s2');
  assert.equal(breakEnd.session,null);assert.equal(breakEnd.next.phase,'focus');
  assert.equal(finishPhaseFocus60(s,11000000,true,'next').next.status,'ready');
  const manual=finishPhaseFocus60({...s,autoNext:false},11000,true,'next');
  assert.equal(manual.next.status,'ready');
});
test('5.3 countdown imports its actual running deadline, including a completed background interval',()=>{
  const previous={durationMs:10000,remainingMs:10000,running:true,deadline:20000};
  const s=legacyFocus60(previous,50000,'legacy-session');
  assert.equal(finishPhaseFocus60(s,50000,true,'n').session.endedAt,20000);
  const paused=legacyFocus60({...previous,remainingMs:4200,deadline:null,running:false},50000,'legacy-session');
  assert.equal(elapsedFocus60(paused,60000),5800);assert.equal(paused.status,'paused');
});

