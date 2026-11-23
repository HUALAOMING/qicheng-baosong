import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './support.mjs';

await setup();
const {ctx}=await import('../js/state.js');
const {fresh}=await import('../js/model.js');
await (await import('../js/data.js')).loadBuiltinData();
ctx.state=fresh();
const {storage}=await import('../js/storage.js');
const resources=await import('../js/resources.js');
const quiz=await import('../js/modules/quiz.js');
function trainingFixture(id,subject,section,category){
  return {schemaVersion:1,bank:{id,name:'导入验收题包',subject,section,version:'1.0.0'},
    questions:[{id:'sample',type:'single-choice',question:'用于验证筛选与保存的合成题',category,difficulty:'medium',
      options:[{id:'A',text:'甲'},{id:'B',text:'乙'}],answer:'A',explanation:'合成题解析'}]};
}
const importedFixture=trainingFixture('training-math-fixture','math','custom','概率');
const {sampleTraining60,prepareTraining60,trainingPage60,matchTraining60}=await import('../js/modules/training60.js');
const {reviewDue60,trainingCounts60,reportTraining60,learningDay60,validateTrainingRows60}=await import('../js/learning-metrics60.js');

test('数学专题保留题目 ID、难度、知识点，重复训练与同一阶段目标按交卷累计',async()=>{
  await resources.initializeResources();
  await resources.importResourceJSON(importedFixture,{newBankName:'数学专项',newBankSubject:'math'});
  await prepareTraining60();assert.match(trainingPage60(),/数学/);
  const questions=await sampleTraining60({subject:'math',topic:'概率',difficulty:'medium',size:20,type:'single-choice'});
  assert.equal(questions.length,1);assert.equal(questions[0].learningQuestionId,'sample');
  const bankId=importedFixture.bank.id,q=questions[0],goalId='goal-math';
  const sample={origin:'custom',bank:{id:bankId,name:'数学',section:'custom',subject:'math'},questions};
  await quiz.initializeQuiz();
  for(const [i,correct] of [false,true,true,false].entries()){
    quiz.quizStart(bankId,'random',1,Math.random,{sampleResource521:sample,goalId});
    const answer=correct?q.answer:q.options.find(o=>o.id!==q.answer).id;
    quiz.quizAnswer(0,answer);await quiz.flushQuizDraft();
    assert.equal((await storage.get(quiz.QUIZ_DRAFT_KEY)).goalId,goalId);
    const record=await quiz.quizSubmit();
    const mark=await storage.get(quiz.quizMarkKey(bankId,q.learningQuestionId));
    assert.equal(mark.lastSessionId,record.id);
    assert.equal(reviewDue60(mark),!correct);
    assert.equal(mark.reviewStep,[0,1,2,0][i]);
    assert.equal(mark.errorCount,[1,1,1,2][i]);
    assert.equal((await storage.get('v60:activities:'+record.id)).goalId,goalId);
    assert.equal(await quiz.quizSubmit(),null);
  }
  const recent=await sampleTraining60({subject:'math',topic:'概率',excludeDays:'1',size:5});
  assert.equal(recent.length,0);
  const wrongPool=await sampleTraining60({subject:'math',scope:'due',size:5});
  assert.equal(wrongPool.length,1);
  const all=await storage.getAll();assert.doesNotThrow(()=>validateTrainingRows60(all));
  const records=Object.entries(all).filter(([k])=>k.startsWith('quiz:record:')).map(([,r])=>r);
  const report=reportTraining60([...records,records[0]],{goalId});
  assert.equal(report.total,4);assert.equal(report.correct,2);assert.equal(report.reviewed,3);assert.equal(report.repeatWrong,1);
  assert.equal(report.daily.get(learningDay60()).total,4);assert.equal(report.bySubject.get('math').correct,2);
  assert.deepEqual(await trainingCounts60({goalId,subject:'math'}),{total:4,correct:2,groups:4});
  assert.equal((await trainingCounts60({subject:'english'})).total,0);
  const [key,row]=Object.entries(all).find(([k])=>k.startsWith('v60:activities:'));
  assert.throws(()=>validateTrainingRows60({...all,[key]:{...row,total:99}}),/不一致/);
});

test('限时模拟恢复使用起始时间锁定答案，整组交卷，未答题不产生真实作答量',async()=>{
  const q=importedFixture.questions[0],bankId=importedFixture.bank.id;
  const sample={origin:'custom',bank:importedFixture.bank,questions:[q]};
  quiz.quizStart(bankId,'random',1,Math.random,{sampleResource521:sample,goalId:'exam-goal',exam:true,limitSeconds:60});
  await quiz.flushQuizDraft();
  const draft=await storage.get(quiz.QUIZ_DRAFT_KEY);
  await storage.set(quiz.QUIZ_DRAFT_KEY,{...draft,startedAt:Date.now()-121000});
  await quiz.initializeQuiz();assert.equal(quiz.quizAnswer(0,q.answer),false);
  assert.doesNotMatch(quiz.quizPage(),new RegExp(q.explanation));
  const record=await quiz.quizSubmit();assert.equal(record.correct,0);assert.equal(record.timing.elapsedSeconds,60);
  assert.deepEqual(record.answers,[null]);
  assert.doesNotThrow(()=>quiz.validateQuizRecords({['quiz:record:'+record.id]:record}));
  assert.equal((await storage.get('v60:activities:'+record.id)).total,0);
});

test('筛选辨别掌握、收藏、错因与暂缓状态，避免空白知识点匹配搜索词',()=>{
  const q={id:'1',category:'几何',tags:['向量'],difficulty:'hard',type:'single-choice'};
  const mark={errorReason:'审题错误',wrong:true,favorite:true,mastered:false,reviewPending:true,nextReviewAt:'2026-11-22T12:00:00Z'};
  assert.equal(matchTraining60(q,mark,{scope:'due'},null,null,new Date('2026-11-21T12:00:00Z')),false);
  assert.equal(matchTraining60(q,mark,{scope:'favorite',difficulty:'hard',topic:'向量',reason:'审题错误'}),true);
  assert.equal(matchTraining60(q,mark,{scope:'mastered'}),false);
  assert.equal(matchTraining60(q,mark,{scope:'unmastered',reason:'知识点不熟悉'}),false);
});


test('导入自定义题包并筛题，重复导入保留题包内外的关联记录',async()=>{
  const secondFixture=trainingFixture('training-chinese-fixture','chinese','chinese-usage','标点');
  const prior=await storage.getPrefix('quiz:mark:');
  await resources.importResourceJSON(secondFixture,{targetBankId:'chinese-usage'});
  const saved=await sampleTraining60({subject:'chinese',size:20});
  const installed=saved.filter(q=>q.learningBankId===secondFixture.bank.id);
  assert.equal(installed.length,1);
  assert.equal(new Set(installed.map(q=>q.learningQuestionId)).size,1);
  assert.ok(installed.every(q=>q.options.some(o=>o.id===q.answer)&&q.explanation));
  const focused=await sampleTraining60({subject:'chinese',size:10,topic:'标点'});
  assert.ok(focused.some(q=>q.learningQuestionId==='sample'));
  await resources.importResourceJSON(secondFixture,{targetBankId:'chinese-usage'});
  assert.deepEqual(await storage.getPrefix('quiz:mark:'),prior);
  assert.equal(resources.listImportedQuizPackSummaries().filter(p=>p.bank.id===secondFixture.bank.id).length,1);
});
