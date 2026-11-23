import {storage} from './storage.js';
import {initializeResources,listPracticeBankSummaries} from './resources.js';

function learningDay60(value=new Date()) {
  const date=new Date(value);
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}

function reviewDue60(mark, now=new Date()) {
  return !!(mark.reviewPending??mark.wrong) && !mark.mastered && (!mark.nextReviewAt || learningDay60(mark.nextReviewAt)<=learningDay60(now));
}

async function getDueReviewCount60() {
  return Object.values(await storage.getPrefix('quiz:mark:')).filter(m=>reviewDue60(m)).length;
}

function reportTraining60(history,{from='',to='',subject='',goalId=''}={},subjects=new Map()) {
  const daily=new Map(),weekly=new Map(),bySubject=new Map(),byTopic=new Map();
  const result={groups:0,total:0,correct:0,reviewed:0,reviewCorrect:0,repeatWrong:0,wrong:0};
  const seenRecords=new Set(),previouslyWrong=new Set();
  function add(bucket,key,correct) {
    const item=bucket.get(key)||{total:0,correct:0};
    item.total++;item.correct+=Number(correct);bucket.set(key,item);
  }
  const chronological=[...history].sort((a,b)=>a.submittedAt.localeCompare(b.submittedAt)||a.id.localeCompare(b.id));
  for(const record of chronological) {
    if(seenRecords.has(record.id))continue;
    seenRecords.add(record.id);
    const date=learningDay60(record.submittedAt),start=new Date(record.submittedAt);
    start.setDate(start.getDate()-(start.getDay()+6)%7);
    const week=learningDay60(start);
    const included=(!from||date>=from)&&(!to||date<=to)&&(!goalId||record.goalId===goalId);
    let counted=false;
    record.questions.forEach((q,index)=>{
      const source=q.learningBankId||record.bankId;
      const key=JSON.stringify([source,q.learningQuestionId||q.id]), discipline=q.trainingSubject||subjects.get(source)||subjects.get(record.bankId)||'custom';
      const correct=q.answer===record.answers[index], attempted=record.answers[index]!==null;
      if(included && (!subject||subject===discipline)){
        counted=true;
        if(attempted){
          result.total++;result.correct+=Number(correct);
          add(daily,date,correct);add(weekly,week,correct);add(bySubject,discipline,correct);
          const topics=[...new Set([q.category,...(q.tags||[])].filter(Boolean))];
          for(const topic of topics.length?topics:['未分类'])add(byTopic,topic,correct);
          if(previouslyWrong.has(key)){
            result.reviewed++;result.reviewCorrect+=Number(correct);result.repeatWrong+=Number(!correct);
          }
          if(!correct)result.wrong++;
        }
      }
      if(!correct)previouslyWrong.add(key);
    });
    result.groups+=Number(counted);
  }
  return {...result,daily,weekly,bySubject,byTopic};
}

async function readTrainingHistory60({from='',to=''}={}) {
  // Retain only scoring fields while walking the primary-key index in small pages.
  const rows=[];
  const collect=records=>{
    for(const record of Object.values(records)){
      const day=learningDay60(record.submittedAt);
      if((from&&day<from)||(to&&day>to))continue;
      const {id,goalId,submittedAt,bankId,answers}=record;
      const questions=record.questions.map(({id,learningBankId,learningQuestionId,trainingSubject,category,tags,answer})=>({id,learningBankId,learningQuestionId,trainingSubject,category,tags,answer}));
      rows.push({id,goalId,submittedAt,bankId,answers,questions});
    }
  };
  if(!globalThis.IDBKeyRange){collect(await storage.getPrefix('quiz:record:'));return rows;}
  let after='';
  do{
    const page=await storage.getPrefixPage('quiz:record:',{after,limit:40});
    collect(page);
    const keys=Object.keys(page);after=keys.length===40?keys.at(-1):'';
  }while(after);
  return rows;
}

async function trainingCounts60(filters={}) {
  // Plan/task calculations count actual answers, including pre-6.0 records.
  await initializeResources({metadataOnly:true});
  if(globalThis.IDBKeyRange){
    const result={total:0,correct:0,groups:0};
    const subjectIds=new Map(listPracticeBankSummaries().flatMap(({bank,sourceBankIds})=>sourceBankIds.map(id=>[id,bank.subject])));
    let after='';
    do{
      const page=await storage.getPrefixPage('quiz:record:',{after,limit:100,keysOnly:true}),keys=Object.keys(page);
      const indexes=await storage.readMany(keys.map(key=>'v60:activities:'+key.slice('quiz:record:'.length)));
      const legacy=[];
      keys.forEach((key,index)=>{
        const activity=indexes[index];
        if(!activity?.subjectTotals||activity.deleted){legacy.push(key);return;}
        const day=learningDay60(activity.submittedAt);
        if(filters.from&&day<filters.from||filters.to&&day>filters.to||filters.goalId&&filters.goalId!==activity.goalId)return;
        const counts=filters.subject?activity.subjectTotals[filters.subject]:activity;
        if(counts){result.groups++;result.total+=counts.total;result.correct+=counts.correct;}
      });
      if(legacy.length){
        const counts=reportTraining60((await storage.readMany(legacy)).filter(Boolean),filters,subjectIds);
        result.groups+=counts.groups;result.total+=counts.total;result.correct+=counts.correct;
      }
      after=keys.length===100?keys.at(-1):'';
    }while(after);
    return result;
  }
  const rows=await readTrainingHistory60(filters);
  const subjects=new Map(listPracticeBankSummaries().flatMap(({bank,sourceBankIds})=>sourceBankIds.map(id=>[id,bank.subject])));
  const {total,correct,groups}=reportTraining60(rows,filters,subjects);
  return {total,correct,groups};
}

function reviewHistory60(history,bankId,questionId) {
  return history.flatMap(record=>record.questions.flatMap((q,i)=>
    (q.learningBankId||record.bankId)===bankId && (q.learningQuestionId||q.id)===questionId
    ? [{id:record.id,at:record.submittedAt,correct:q.answer===record.answers[i],answered:record.answers[i]!==null}] : []))
    .sort((a,b)=>a.at.localeCompare(b.at));
}

function validateTrainingRows60(records) {
  for(const [key,row] of Object.entries(records)){
    if(key.startsWith('v60:activities:')){
      if(!row||typeof row.id!=='string'||key!=='v60:activities:'+row.id||!Number.isSafeInteger(row.rev)||row.rev<1)throw Error('训练活动编号或修订号无效。');
      if(row.deleted===true)continue;
      const record=records['quiz:record:'+row.id];
      if(row.subjectTotals){
        const totals=new Map();
        record?.questions?.forEach((q,i)=>{if(record.answers[i]===null)return;const subject=q.trainingSubject||'custom',counts=totals.get(subject)||{correct:0,total:0};counts.total++;counts.correct+=Number(record.answers[i]===q.answer);totals.set(subject,counts);});
        if(Object.keys(row.subjectTotals).length!==totals.size||[...totals].some(([s,c])=>row.subjectTotals[s]?.total!==c.total||row.subjectTotals[s]?.correct!==c.correct))throw Error('训练学科汇总不一致。');
      }
      if(row.kind!=='quiz'||!record||!Array.isArray(record.answers)||row.submittedAt!==record.submittedAt||row.total!==record.answers.filter(v=>v!==null).length||row.correct!==record.correct||row.goalId!==(record.goalId||''))throw Error('训练活动与实际交卷记录不一致：'+row.id);
    }
    if(key.startsWith('quiz:mark:') && row){
      for(const date of [row.firstWrongAt,row.lastPracticedAt,row.nextReviewAt]){
        if(date!=null && (typeof date!=='string'||!Number.isFinite(Date.parse(date))))throw Error('复习日期无效。');
      }
      if(row.reviewStep!==undefined&&(!Number.isInteger(row.reviewStep)||row.reviewStep<0||row.reviewStep>3))throw Error('复习级别无效。');
      if(row.errorCount!==undefined&&(!Number.isSafeInteger(row.errorCount)||row.errorCount<0))throw Error('错题次数无效。');
      if(row.errorReason!==undefined&&(typeof row.errorReason!=='string'||row.errorReason.length>100))throw Error('错因无效。');
      if(row.corrections!==undefined && (!Array.isArray(row.corrections)||new Set(row.corrections.map(note=>note?.id)).size!==row.corrections.length||row.corrections.some(note=>!note||typeof note.id!=='string'||!note.id||typeof note.text!=='string'||note.text.length>4000||!Number.isFinite(Date.parse(note.at)))))throw Error('订正记录无效。');
    }
  }
}
export {validateTrainingRows60,readTrainingHistory60,learningDay60,reviewDue60,getDueReviewCount60,reportTraining60,trainingCounts60,reviewHistory60};
