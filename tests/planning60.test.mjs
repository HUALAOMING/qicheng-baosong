import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDay60,countdown60,goalMeasure60,validatePlanningRows60,planStageOrder60,planStageWindow60} from '../js/planning-model60.js';

test('event calendar days follow their own zone at midnight and across DST',()=>{
 const event={date:'2026-03-09',zone:'America/New_York'};
 assert.equal(countdown60(event,Date.parse('2026-03-08T04:58Z')).days,2);
 assert.equal(countdown60(event,Date.parse('2026-03-08T05:01Z')).days,1);
 assert.equal(countdown60(event,Date.parse('2026-03-09T04:00Z')).days,0);
 assert.equal(countdown60(event,Date.parse('2026-03-10T04:00Z')).ended,true);
 assert.equal(countdown60({...event,zone:'Asia/Shanghai'},Date.parse('2026-03-08T16:00Z')).days,0);
});
test('timed milestones reject nonexistent wall times and select first occurrence during rollback',()=>{
 assert.throws(()=>countdown60({date:'2026-03-08',time:'02:30',zone:'America/New_York'}));
 const e={date:'2026-11-01',time:'01:30',zone:'America/New_York'};
 assert.deepEqual(countdown60(e,Date.parse('2026-11-01T05:00Z')),{minutes:30,days:0,ended:false});
 assert.equal(countdown60(e,Date.parse('2026-11-01T05:30Z')).ended,true);
 assert.throws(()=>calendarDay60('2026-02-29'));
});
test('a goal uses exactly one measure and counts the same source ID once',()=>{
 const one={id:'q',goalId:'g',total:10,correct:7}, session={id:'f',goalId:'g',durationMs:900000};
 const rows={activities:[one,one,{...one,id:'else',goalId:'other'}],sessions:[session,session],tasks:[{id:'t',goalId:'g',done:true}]};
 for(const [source,expected] of Object.entries({manual:2,tasks:1,questions:10,accuracy:70,focus:0.25})){
   assert.equal(goalMeasure60({id:'g',source,target:100,value:2},rows).value,expected);
 }
});
test('selective merge rejects dangling stages and malformed dates before commit',()=>{
 const p={id:'p',title:'Test',start:'2026-04-01',end:'2026-05-01',status:'active'};
 const records={'v60:plans:p':p,'v60:stages:s':{...p,id:'s',planId:'p'},'v60:events:e':{id:'e',stageId:'s',zone:'Asia/Shanghai',title:'Exam',date:'2026-05-01'}};
 assert.doesNotThrow(()=>validatePlanningRows60(records));
 assert.throws(()=>validatePlanningRows60({...records,'v60:plans:p':{...p,deleted:true}}));
 assert.throws(()=>validatePlanningRows60({...records,'v60:events:e':{...records['v60:events:e'],zone:'invalid'}}));
});

test('standalone stages validate without rewriting legacy plan links',()=>{
 const legacy={id:'old',title:'Earlier plan',start:'2026-04-01',end:'2026-05-01',status:'active'};
 const standalone={id:'free',title:'Standalone stage',start:legacy.start,end:legacy.end,status:'planned'};
 const records={
   'v60:plans:old':legacy,
   'v60:stages:old-stage':{...standalone,id:'old-stage',planId:'old'},
   'v60:stages:free':standalone,
   'v60:goals:goal':{id:'goal',title:'Checklist item',stageId:'free',type:'milestone',source:'manual',target:1,value:0,checked:true},
   'v60:events:event':{id:'event',title:'New milestone',stageId:'free',zone:'Asia/Shanghai',date:'2026-04-22'}
 };
 assert.doesNotThrow(()=>validatePlanningRows60(records));
 assert.throws(()=>validatePlanningRows60({...records,'v60:stages:free':{...standalone,deleted:true}}));
 assert.throws(()=>validatePlanningRows60({...records,'v60:goals:goal':{...records['v60:goals:goal'],checked:'yes'}}));
});
test('checklist completion is reversible and quantitative completion follows the measured value',()=>{
 const checklist={id:'task',type:'milestone',source:'manual',target:1,value:0};
 const quantity={id:'quantity',type:'quantity',source:'manual',target:10,value:4};
 const rows={activities:[],sessions:[],tasks:[]};
 assert.equal(goalMeasure60({...checklist,checked:true},rows).complete,true);
 assert.equal(goalMeasure60({...checklist,checked:false},rows).complete,false);
 assert.deepEqual(goalMeasure60({...quantity,checked:true},rows),{value:4,percent:40,complete:false});
 assert.deepEqual(goalMeasure60({...quantity,value:10,checked:false},rows),{value:10,percent:100,complete:true});
});
test('stages sort by start then end, retain tied order, and include both boundary dates',()=>{
 const stages=[
   {id:'finished',start:'2026-10-01',end:'2026-11-19',order:5},
   {id:'later',start:'2026-11-21',end:'2026-12-01',order:1},
   {id:'longer',start:'2026-11-20',end:'2026-11-24',order:0},
   {id:'current',start:'2026-11-20',end:'2026-11-20',status:'paused',order:8},
   {id:'tied',start:'2026-11-20',end:'2026-11-20',order:4}
 ].sort(planStageOrder60);
 assert.deepEqual(stages.map(stage=>stage.id),['finished','current','tied','longer','later']);
 assert.equal(planStageWindow60(stages,'2026-09-30').next.id,'finished');
 assert.deepEqual(planStageWindow60(stages,'2026-11-20').active.map(stage=>stage.id),['current','tied','longer']);
 assert.deepEqual(planStageWindow60(stages,'2026-12-02'),{active:[],next:null});
});
