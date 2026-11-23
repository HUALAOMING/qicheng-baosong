import {esc,tr,toast} from '../utils/helpers.js';
import {ctx} from '../state.js';
import {go3} from '../app.js';
import {stageOverview60,chooseOverviewStage60,showPlanStage60,setPlanGoalChecked60} from './planning60.js';

const stageHomeRendered60=new WeakMap();

function stageHomeMarkup60(){
  return '<section class="stage-overview60" aria-labelledby="stageHomeTitle60" aria-busy="true" data-stage-overview60><h2 id="stageHomeTitle60">'+tr('当前阶段学习目标','Current stage objectives')+'</h2></section>';
}

function stageHomeDate60(date,today){
  const options={month:'short',day:'numeric'};
  if(date.slice(0,4)!==today.slice(0,4))options.year='numeric';
  const label=new Date(date+'T12:00:00').toLocaleDateString(ctx.state.uiLang==='en'?'en':'zh-CN',options);
  return '<time datetime="'+esc(date)+'">'+esc(label)+'</time>';
}

function stageHomeGoal60({goal,measure,quantified}){
  const name=esc(goal.title);
  if(!quantified)return '<li><label class="stage-overview-check60"><input type="checkbox" data-stage-goal60="'+esc(goal.id)+'"'+(measure.complete?' checked':'')+'><span>'+name+'</span></label></li>';
  const value=Number(measure.value.toFixed(2));
  return '<li class="stage-overview-quantity60"><div><span>'+name+'</span><small>'+value+' / '+goal.target+'</small></div>'+
    '<progress max="100" value="'+measure.percent+'" aria-label="'+name+'"></progress></li>';
}

function stageHomeContent60(){
  const {current,active,upcoming,today,goals,complete,total,stageCount,daysRemaining}=stageOverview60();
  const title='<h2 id="stageHomeTitle60">'+tr('当前阶段学习目标','Current stage objectives')+'</h2>';
  if(!current){
    const message=stageCount?tr('所有学习阶段均已结束。','All study stages have ended.'):tr('添加学习阶段，在这里查看近期目标和完成进度。','Add a stage to see what’s coming up and track progress here.');
    return '<header>'+title+'<button type="button" data-stage-open60="">'+tr('打开学习规划','Open study plan')+'</button></header><p class="stage-overview-empty60">'+message+'</p>';
  }
  const switcher=active.length>1?'<label class="stage-overview-select60"><span>'+tr('同时进行的阶段','Overlapping stages')+'</span><select data-stage-choice60>'+
    active.map(stage=>'<option value="'+esc(stage.id)+'"'+(stage.id===current.id?' selected':'')+'>'+esc(stage.title+' · '+stage.start+' – '+stage.end)+'</option>').join('')+'</select></label>':'';
  const status=upcoming?tr('未开始','Upcoming'):daysRemaining===0?tr('今天结束','Ends today'):tr('剩余 '+daysRemaining+' 天',daysRemaining+' day'+(daysRemaining===1?'':'s')+' left');
  const summary=tr(complete+' / '+total+' 已完成',complete+' / '+total+' completed');
  const progress=total?'<div class="stage-overview-progress60"><span>'+tr('目标进度','Objective progress')+'</span><strong>'+summary+'</strong>'+
    '<progress aria-label="'+tr('阶段目标完成进度','Stage objective completion')+'" max="'+total+'" value="'+complete+'"></progress></div>':'';
  const list=total?'<ul class="stage-overview-goals60">'+goals.slice(0,4).map(stageHomeGoal60).join('')+'</ul>':
    '<p class="stage-overview-empty60">'+tr('此阶段还没有目标。','No objectives for this stage yet.')+'</p>';
  return '<header>'+title+'<button type="button" data-stage-open60="'+esc(current.id)+'">'+tr(total>4?'查看全部':'查看阶段',total>4?'View all':'View stage')+'</button></header>'+
    switcher+'<div class="stage-overview-body60"><div class="stage-overview-summary60"><h3>'+esc(current.title)+'</h3>'+
    '<div class="stage-overview-meta60"><span>'+stageHomeDate60(current.start,today)+' – '+stageHomeDate60(current.end,today)+'</span><span class="stage-overview-status60">'+status+'</span></div>'+
    progress+'</div>'+list+'</div>';
}

function bindStageHome60(root,focused=document.activeElement){
  if(!root?.isConnected)return;
  const html=stageHomeContent60();
  if(stageHomeRendered60.get(root)===html)return;
  root.innerHTML=html;
  root.removeAttribute('aria-busy');
  stageHomeRendered60.set(root,html);
  const details=root.querySelector('[data-stage-open60]');
  details.onclick=()=>details.dataset.stageOpen60?showPlanStage60(details.dataset.stageOpen60):go3('planning60');
  const selector=root.querySelector('[data-stage-choice60]');
  if(selector){
    selector.onchange=()=>{
      chooseOverviewStage60(selector.value);
      bindStageHome60(root);
    };
    if(focused?.hasAttribute('data-stage-choice60')&&!focused.isConnected)selector.focus({preventScroll:true});
  }
  for(const checkbox of root.querySelectorAll('[data-stage-goal60]')){
    checkbox.onchange=async()=>{
      const checked=checkbox.checked;
      const hadFocus=document.activeElement===checkbox;
      checkbox.disabled=true;
      try{
        await setPlanGoalChecked60(checkbox.dataset.stageGoal60,checked);
        const focused=document.activeElement;
        const restore=hadFocus&&focused===document.body?checkbox:focused;
        bindStageHome60(root,restore);
      }catch(error){
        checkbox.checked=!checked;
        toast(error.message);
      }finally{
        checkbox.disabled=false;
      }
    };
    if(!focused?.isConnected&&focused?.dataset.stageGoal60===checkbox.dataset.stageGoal60)checkbox.focus({preventScroll:true});
  }
}

export {stageHomeMarkup60,bindStageHome60};
