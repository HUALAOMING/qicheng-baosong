import {validatePlanningRows60} from './planning-model60.js';
import {validateTrainingRows60} from './learning-metrics60.js';
import {validateTaskRows60} from './task-model60.js';
import {validateFocusRows60} from './focus-model60.js';
import {storage} from './storage.js';
import {captureBackup60,createSnapshot60,verifyEnvelope60} from './safety60.js';
import {assertJSON,validateDraft} from './utils/validation.js';
import {validateResourceRecords} from './resources.js';
import {validateQuizRecords} from './modules/quiz.js';
import {validateJournalRecords} from './modules/journal.js';
import {validateHomeRecords} from './modules/home.js';
import {validateExamCalendarRecords} from './modules/exam-calendar.js';
import {ctx} from './state.js';

function validateRecords60(records){
 assertJSON(records);validatePlanningRows60(records);validateTrainingRows60(records);validateTaskRows60(records);validateFocusRows60(records);
 if(records.current)validateDraft(records.current);
 validateResourceRecords(records,{allowOfficial:true});validateQuizRecords(records);
 validateJournalRecords(records);validateHomeRecords(records);validateExamCalendarRecords(records);
 for(const [key,row] of Object.entries(records)){
  if(!key.startsWith('v60:'))continue;
  const [,collection,...id]=key.split(':');
  if(!/^[A-Za-z][A-Za-z0-9]*$/.test(collection)||!row||typeof row.id!=='string'||row.id!==id.join(':')||!row.id||
    !Number.isSafeInteger(row.rev)||row.rev<1||typeof row.sourceDevice!=='string'||!Number.isFinite(Date.parse(row.updatedAt)))
   throw new Error('6.0 记录编号或修订信息无效：'+key);
 }
}
function safetyModule60(path){
 const key=path[0];
 if(key==='current')return ['introductions','learning','versions','experiences','assets','assetFolders'].includes(path[1])?path[1]:'个人资料';
 if(key.startsWith('v60:'))return key.split(':')[1];
 if(key.startsWith('resource:')||key==='settings:quiz-library')return '题库与资源';
 return key.split(':')[0];
}
function safetyCompare60(a,b){
 if(a===b)return true;
 if(a==null||b==null||typeof a!=='object'||typeof b!=='object')return false;
 if(Array.isArray(a)!==Array.isArray(b))return false;
 const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&safetyCompare60(a[k],b[k]));
}
function diffRecords60(local,incoming){
 const changes=[];
 const visit=(a,b,path,decide)=>{
  // Split workspace sections, bank questions and keyed collections into rows.
  const root=path[0],objects=(a===undefined||a&&typeof a==='object'&&!Array.isArray(a))&&(b===undefined||b&&typeof b==='object'&&!Array.isArray(b));
  const splitObjects=!path.length||root==='current'&&(path.length===1||path.length===2&&['profile','learning','statement','academics'].includes(path[1]))||
    path.length===1&&(root==='settings:quiz-library'||root.startsWith('resource:')&&(a?.bank||b?.bank));
  if(splitObjects&&objects){
   const result=Object.create(null);
   for(const k of new Set([...Object.keys(a||{}),...Object.keys(b||{})])){
    const val=visit(a?.[k],b?.[k],[...path,k],decide);
    if(val!==undefined)result[k]=val;
   }
   return Object.keys(result).length||!path.length?result:undefined;
  }
  const listA=a??[],listB=b??[];
  if(Array.isArray(listA)&&Array.isArray(listB)&&(listA.length||listB.length)&&[...listA,...listB].every(v=>v&&typeof v.id==='string')){
   const am=new Map(listA.map(v=>[v.id,v])),bm=new Map(listB.map(v=>[v.id,v]));
   if(am.size!==listA.length||bm.size!==listB.length)throw new Error('备份含重复编号：'+path.join('/'));
   const preferIncoming=(decide?.modules?.[safetyModule60(path)]||decide?.defaultMode)==='incoming',source=preferIncoming?[...bm.keys(),...am.keys()]:[...am.keys(),...bm.keys()];
   const values=[];for(const id of new Set(source)){
    const value=visit(am.get(id),bm.get(id),[...path,id],decide);
    if(value!==undefined)values.push(value);
   }
   if(values.length)return values;
   if(a!==undefined&&b!==undefined)return [];
   return (preferIncoming?b:a)===undefined?undefined:[];
  }
  let equal=safetyCompare60(a,b);
  if(!equal&&root?.startsWith('v60:')&&a&&b){
   const {rev:ar,...ac}=a,{rev:br,...bc}=b;equal=safetyCompare60(ac,bc);
  }
  if(equal)return a;
  const id=JSON.stringify(path),module=safetyModule60(path),type=a===undefined?'new':b===undefined?'local':b?.deleted?'delete':'conflict';
  if(!decide){changes.push({id,module,type,path,local:a,incoming:b});return a;}
  const mode=decide.modules?.[module]||decide.defaultMode||'merge',choice=decide.rows?.[id]||(mode==='merge'?(type==='new'?'incoming':'local'):mode);
  if(choice!=='incoming')return a;
  if(root?.startsWith('v60:')&&a){
   if(!b)return {...a,deleted:true,rev:a.rev+1};
   return {...b,rev:Math.max(a.rev,b.rev)+1};
  }
  return b;
 };
 visit(local,incoming,[],null);
 return {changes,resolve:(selection={})=>visit(local,incoming,[],selection)};
}
async function planRecovery60(incoming){
 await verifyEnvelope60(incoming);validateRecords60(incoming.records);
 const local=await captureBackup60('恢复前保护');
 return {local,incoming,diff:diffRecords60(local.records,incoming.records)};
}
async function commitRecovery60(plan,selection){
 if(ctx.busy||ctx.persistencePaused||ctx.uploadBusy||ctx.dirty301||ctx.saveError)throw new Error('请先完成编辑区的保存，再确认恢复。');
 ctx.busy=true;ctx.persistencePaused=true;
 try{
  const records=plan.diff.resolve(selection);validateRecords60(records);
  if(plan.local.clock!==(await storage.get('@521:clock')||0))throw new Error('预览后本机已有新修改，请重新比较。');
  const snapshot=await createSnapshot60('恢复或合并前',plan.local);
  const audit={source:plan.incoming.id,at:new Date().toISOString(),before:snapshot.id,selection};
  const meta=await storage.getPrefix('meta:');
  delete meta['meta:journal-overview'];delete meta['meta:device-preferences53'];
  delete records['settings:learning-overview53'];
  await storage.replaceAll({...meta,...records,['merge-history:'+plan.incoming.id]:audit},{expectedClock:plan.local.clock});
  return snapshot;
 }finally{ctx.busy=false;ctx.persistencePaused=false;}
}
export {validateRecords60,diffRecords60,planRecovery60,commitRecovery60};
