import {$,esc,tr} from '../utils/helpers.js';
import {storage} from '../storage.js';
import {list60} from '../workbench-data60.js';
import {initializeResources,listPracticeBankSummaries,listPracticeSubjects,queryQuestions} from '../resources.js';
import {startReview53,quizMarkKey} from './quiz.js';
import {reviewDue60,learningDay60,reportTraining60,readTrainingHistory60} from '../learning-metrics60.js';

let trainingGoals60=[],trainingDue60=0;
const reasonOptions60=['知识点不熟悉','审题错误','理解偏差','推理错误','计算错误','时间不足','其他'];

async function prepareTraining60(){
  const [,goals,marks]=await Promise.all([initializeResources({metadataOnly:true}),list60('goals'),storage.getPrefix('quiz:mark:')]);
  trainingGoals60=goals.filter(g=>['questions','accuracy'].includes(g.source));
  trainingDue60=Object.values(marks).filter(m=>reviewDue60(m)).length;
}

function trainingField60(name,label,options){
  return '<label class="field"><span>'+label+'</span><select name="'+name+'">'+options.map(([v,n])=>'<option value="'+esc(v)+'">'+esc(n)+'</option>').join('')+'</select></label>';
}
function practiceNav60(route) {
  // Compatibility for older app shells. Phase II renders one practice navigation.
  const tabs=[['quiz','普通练习','Practice'],['training60','专项训练与模拟','Targeted practice and exams']];
  return '<nav class="learning-nav53" aria-label="'+tr('练习中心','Practice center')+'">'+tabs.map(([id,zh,en])=>'<button type="button" data-go3="'+id+'" '+(route===id?'aria-current="page"':'')+'>'+tr(zh,en)+'</button>').join('')+'</nav>';
}
function trainingPage60(){
  const all=tr('全部','All'),subjects=listPracticeSubjects().map(s=>[s.id,s.name]);
  return '<header class="page-head"><h1>'+tr('专项训练与计时模拟','Targeted practice and timed exams')+'</h1></header>'+
    '<section class="panel"><p>'+tr('今日到期错题','Due for review today')+' · '+trainingDue60+'</p><form id="trainingForm60">'+
    '<div class="learning-filters53">'+trainingField60('mode',tr('训练模式','Mode'),[['practice',tr('专项练习','Targeted practice')],['exam',tr('计时模拟','Timed exam')]])+
    trainingField60('subject',tr('学科','Subject'),[['',all],...subjects])+trainingField60('scope',tr('选题范围','Question pool'),[['all',all],['due',tr('已到复习日','Due')],['wrong',tr('历史错题','Previously wrong')],['unmastered',tr('待掌握','Unmastered')],['favorite',tr('已收藏','Favorites')],['mastered',tr('已掌握','Mastered')]])+
    '<label class="field"><span>'+tr('题数','Group size')+'</span><input name="size" type="number" value="10" min="1" max="200" required></label>'+
    '<label class="field" data-exam-time60 hidden><span>'+tr('考试分钟数','Exam minutes')+'</span><input name="minutes" type="number" min="1" max="180" value="30"></label></div>'+
    '<details><summary>'+tr('知识点、难度及更多条件','Topic, difficulty and more')+'</summary><div class="learning-filters53">'+
    '<label class="field"><span>'+tr('知识点（分类或标签）','Topic (category or tag)')+'</span><input name="topic" maxlength="200"></label>'+
    trainingField60('type',tr('题型','Question type'),[['',all],['single-choice',tr('单选','Multiple choice')],['true-false',tr('判断','True or false')]])+
    trainingField60('difficulty',tr('难度','Difficulty'),[['',all],['easy',tr('基础','Easy')],['medium',tr('中等','Medium')],['hard',tr('挑战','Hard')],['unrated',tr('未标注','Unrated')]])+
    '<label class="field"><span>'+tr('错误原因','Error reason')+'</span><input name="reason" list="reason60" maxlength="100"></label><datalist id="reason60">'+reasonOptions60.map(v=>'<option value="'+esc(v)+'">').join('')+'</datalist>'+
    '<label class="field"><span>'+tr('排除最近几天练过的题','Exclude questions practiced in the last N days')+'</span><input name="excludeDays" type="number" min="0" max="365" value="0"></label></div></details>'+
    trainingField60('goalId',tr('计入阶段目标','Link to goal'),[['',tr('无','None')],...trainingGoals60.map(g=>[g.id,g.title])])+
    '<button class="primary" type="submit">'+tr('开始本组','Start group')+'</button><p role="status" id="trainingFeedback60"></p></form>'+
    '</section>';
}
function trainingReportMarkup60(){
  const week=new Date();
  week.setDate(week.getDate()-6);
  return '<section class="panel"><h2>'+tr('训练报告','Practice report')+'</h2><form id="trainingReport60" class="learning-filters53"><label>'+tr('开始日期','From')+'<input type="date" name="from" value="'+learningDay60(week)+'" required></label><label>'+tr('结束日期','To')+'<input type="date" name="to" value="'+learningDay60()+'" required></label><button>'+tr('查看报告','View report')+'</button></form><div id="trainingResults60" aria-live="polite"></div></section>';
}

function matchTraining60(q, mark, filter, lastDate, cutoff, now=new Date()){
  const scope=filter.scope||'all';
  const wrong=!!(mark.lastWrongAt||mark.firstWrongAt||mark.wrong||mark.errorCount);
  if(scope==='due'&&!reviewDue60(mark,now)||scope==='wrong'&&!wrong||scope==='unmastered'&&mark.mastered||scope==='favorite'&&!mark.favorite||scope==='mastered'&&!mark.mastered)return false;
  const topic=(filter.topic||'').trim().toLocaleLowerCase();
  return (!filter.type||q.type===filter.type) && (!filter.difficulty||(q.difficulty||'unrated')===filter.difficulty)
    && (!topic||[q.category,...(q.tags||[])].some(s=>String(s||'').toLocaleLowerCase().includes(topic)))
    && (!filter.reason||mark.errorReason===filter.reason.trim()) && (!cutoff||!lastDate||lastDate<cutoff);
}

async function sampleTraining60(filter){
  const size=Number(filter.size);
  if(!Number.isInteger(size)||size<1||size>200)throw Error('题数应为 1–200 的整数。');
  const marks=await storage.getPrefix('quiz:mark:'),recent=new Map();
  let cutoff='';
  if(Number(filter.excludeDays)>0){
    const date=new Date();date.setDate(date.getDate()-Number(filter.excludeDays)+1);cutoff=learningDay60(date);
    for(const record of await readTrainingHistory60({from:cutoff})){
      record.questions.forEach((q,i)=>{
        if(record.answers[i]!==null)recent.set(quizMarkKey(q.learningBankId||record.bankId,q.learningQuestionId||q.id),learningDay60(record.submittedAt));
      });
    }
  }
  const result=[],visited=new Set();
  let eligible=0;
  for(const {bank,origin,sourceBankIds} of listPracticeBankSummaries()){
    if(filter.subject&&bank.subject!==filter.subject)continue;
    for(const source of sourceBankIds){
      if(visited.has(source)||origin==='custom'&&source===bank.id)continue;
      visited.add(source);
      let offset=0,revision;
      do{
        const page=await queryQuestions(source,{offset,limit:100,expectedRevision:revision});
        revision=page.revision;
        for(const q of page.items){
          const key=quizMarkKey(source,q.id);
          if(!matchTraining60(q,marks[key]||{},filter,recent.get(key),cutoff))continue;
          eligible++;
          const slot=eligible<=size?eligible-1:Math.floor(Math.random()*eligible);
          if(slot<size)result[slot]={...q,learningBankId:source,learningQuestionId:q.id,trainingSubject:bank.subject};
        }
        offset=page.nextOffset;
      }while(offset!==null);
    }
  }
  return result;
}

function trainingReportHTML60(report) {
  const pct=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—';
  const subjectName=new Map(listPracticeSubjects().map(s=>[s.id,s.name]));
  function breakdown(title,rows){
    return '<details class="panel"><summary>'+title+'</summary>'+[...rows].map(([label,v])=>'<p>'+esc(subjectName.get(label)||label)+' · '+v.correct+'/'+v.total+' · '+pct(v.correct,v.total)+'</p>').join('')+'</details>';
  }
  if(!report.groups)return '<p>'+tr('这段时间还没有交卷记录。','No submitted groups in this date range.')+'</p>';
  return '<p>'+tr('已交卷','Submitted groups')+' '+report.groups+' · '+tr('实际作答','Questions answered')+' '+report.total+' · '+tr('作答正确率','Answer accuracy')+' '+pct(report.correct,report.total)+'</p>'+
    '<p>'+tr('错题复习题次','Review attempts')+' '+report.reviewed+' · '+tr('其中再次答错','Repeated errors')+' '+report.repeatWrong+' ('+pct(report.repeatWrong,report.reviewed)+')</p>'+
    breakdown(tr('每日数量与正确率','By day'),report.daily)+breakdown(tr('每周数量与正确率','By week'),report.weekly)+breakdown(tr('学科表现','By subject'),report.bySubject)+
    breakdown(tr('知识点（正确率升序）','Topics (lowest accuracy first)'),[...report.byTopic].sort((a,b)=>a[1].correct/a[1].total-b[1].correct/b[1].total));
}

function bindTraining60(){
  const form=$('#trainingForm60');if(!form?.elements?.mode)return;
  form.elements.mode.onchange=()=>{form.querySelector('[data-exam-time60]').hidden=form.elements.mode.value!=='exam';};
  form.onsubmit=async event=>{
    event.preventDefault();const button=form.querySelector('[type=submit]'),status=$('#trainingFeedback60');
    button.disabled=true;status.textContent=tr('正在筛选题目…','Selecting questions…');
    try{
      const fields=Object.fromEntries(new FormData(form)),exam=fields.mode==='exam';
      const questions=await sampleTraining60(fields);
      if(!form.isConnected)return;
      if(!questions.length)throw Error(tr('没有符合条件的题目。请调整筛选，或先在题库管理中导入题目。','No matching questions. Change the filters or import a bank.'));
      await startReview53(questions,exam?tr('计时模拟','Timed exam'):tr('专项训练','Targeted practice'),{size:Number(fields.size),limitSeconds:exam?Number(fields.minutes)*60:0,exam,goalId:fields.goalId});
      status.textContent='';
    }catch(err){status.textContent=err.message;}finally{button.disabled=false;}
  };
}
function bindTrainingReport60(){
  const report=$('#trainingReport60');if(!report)return;
  report.onsubmit=async event=>{
    event.preventDefault();
    const fields=Object.fromEntries(new FormData(report)),out=$('#trainingResults60'),button=report.querySelector('button');
    if(fields.from>fields.to){out.textContent=tr('开始日期须早于或等于结束日期。','Choose an ordered date range.');return;}
    button.disabled=true;out.textContent=tr('正在汇总练习…','Loading results…');
    try{
      const sources=new Map(listPracticeBankSummaries().flatMap(({bank,sourceBankIds})=>sourceBankIds.map(id=>[id,bank.subject])));
      const [history,sessions]=await Promise.all([readTrainingHistory60({to:fields.to}),list60('focusSessions')]);
      const focusMs=sessions.filter(s=>s.date>=fields.from&&s.date<=fields.to).reduce((sum,s)=>sum+s.durationMs,0);
      out.innerHTML=trainingReportHTML60(reportTraining60(history,fields,sources))+'<p>'+tr('实际专注分钟','Focus minutes')+' · '+Math.floor(focusMs/60000)+'</p>';
    }catch(err){out.textContent=err.message;}finally{button.disabled=false;}
  };
}
export {practiceNav60,prepareTraining60,trainingPage60,bindTraining60,matchTraining60,sampleTraining60,trainingReportMarkup60,bindTrainingReport60};
