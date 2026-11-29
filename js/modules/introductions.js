import {ctx} from '../state.js';
import {$,$$,esc,tr,toast,uid} from '../utils/helpers.js';
import {scheduleSave} from '../autosave.js';
import {changed,render,confirmAction,go3} from '../app.js';
import {qcButton,qcEmpty,qcGroup,qcMenu,qcRow} from '../ui-components.js';

let introEditingRoute61='', introInterval52=null, introMenu61;
const introTimers52=new Map();
// A device reading preference, independent of scripts and saved work.
let introFontSize541=18;
try{const saved=Number(localStorage.getItem('qicheng.introductionFontSize'));if(Number.isInteger(saved)&&saved>=14&&saved<=32)introFontSize541=saved;}catch{}
function introFontControl541(){
  return '<div class="intro-font541"><div class="intro-font-heading541"><label for="introFontSize541">'+tr('正文字号','Text size')+'</label><output id="introFontValue541" for="introFontSize541">'+introFontSize541+' px</output></div><div class="intro-font-track541"><span aria-hidden="true">A</span><input id="introFontSize541" type="range" min="14" max="32" step="1" value="'+introFontSize541+'" style="--intro-fill541:'+((introFontSize541-14)/18*100)+'%" aria-controls="introScript541" aria-valuetext="'+introFontSize541+' '+tr('像素','pixels')+'"><span aria-hidden="true">A</span></div></div>';
}
function introductionDuration52(minutes,seconds){
  if(String(minutes).trim()===''&&String(seconds).trim()==='')return 0;
  const m=Number(minutes||0),s=Number(seconds||0);
  return Number.isInteger(m)&&Number.isInteger(s)&&m>=0&&s>=0?m*60+s:NaN;
}
function introductionCount52(text,language){
  if(/中文|汉语|漢語|普通话|chinese|^zh(?:-|$)/i.test(language))return {count:(text.match(/[\p{L}\p{N}]/gu)||[]).length,unit:tr('字','characters')};
  return {count:(text.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu)||[]).length,unit:tr('词','words')};
}
function introductionLabel52(item){return item.title||item.language+' · '+Math.floor(item.durationSeconds/60)+tr('分','m')+(item.durationSeconds%60?item.durationSeconds%60+tr('秒','s'):'');}
function introductionRoute61(id){return 'introduction:'+encodeURIComponent(id);}
function introductionForRoute61(route=ctx.state?.route){
  if(!route?.startsWith('introduction:'))return null;
  try{
    const id=decodeURIComponent(route.slice('introduction:'.length));
    return ctx.state.introductions.find(item=>item.id===id)||null;
  }catch{return null;}
}
function introDurationLabel61(item){
  return Math.floor(item.durationSeconds/60)+tr(' 分 ','m ')+item.durationSeconds%60+tr(' 秒','s');
}
function introductionClock52(id,duration,now=Date.now()){
  const timer=introTimers52.get(id)||{elapsed:0,started:null};
  const elapsed=timer.elapsed+(timer.started!==null?Math.max(0,now-timer.started):0);
  const difference=duration*1000-elapsed;
  return {elapsed,seconds:difference>=0?Math.ceil(difference/1000):Math.floor(-difference/1000),overtime:difference<0,running:timer.started!==null};
}
function introClockText52(clock){return String(Math.floor(clock.seconds/60)).padStart(2,'0')+':'+String(clock.seconds%60).padStart(2,'0');}
function introductionTimerAction52(item,action,now=Date.now()){
  const timer=introTimers52.get(item.id)||{elapsed:0,started:null};
  if(action==='reset'){timer.elapsed=0;timer.started=null;}
  else if(action==='toggle'){
    if(timer.started!==null){timer.elapsed+=Math.max(0,now-timer.started);timer.started=null;}
    else timer.started=now;
  }
  introTimers52.set(item.id,timer);return introductionClock52(item.id,item.durationSeconds,now);
}
function blankIntroduction52(){return {id:'',title:'',language:'',minutes:'1',seconds:'0',note:'',body:''};}
function startIntroduction52(){
  // An existing-version edit must never turn the New version action into an update.
  if(ctx.state.introductionDraft.id)ctx.state.introductionDraft=blankIntroduction52();
  introEditingRoute61='self-introductions';
}
function resetIntroductions52(){
  clearInterval(introInterval52);introInterval52=null;
  introEditingRoute61='';introTimers52.clear();
}
function introForm52(){
  const d=ctx.state.introductionDraft,count=introductionCount52(d.body,d.language);
  return '<section class="panel intro-form52"><h2>'+tr(d.id?'编辑自我介绍':'新增自我介绍',d.id?'Edit introduction':'New introduction')+'</h2><form id="introductionForm52"><div class="grid2"><label class="field"><span>'+tr('版本名称（选填）','Version name (optional)')+'</span><input name="title" maxlength="200" value="'+esc(d.title)+'" placeholder="例如：英文1分钟版"></label><label class="field"><span>'+tr('自我介绍语言 *','Language *')+'</span><input name="language" required maxlength="100" value="'+esc(d.language)+'" placeholder="中文 / 英语 / 其他语种"></label></div><label class="field"><span>'+tr('自我介绍时长 *','Duration *')+'</span><div class="intro-duration52"><input name="minutes" type="number" min="0" max="1440" step="1" aria-label="分钟" value="'+esc(d.minutes)+'"><span>'+tr('分钟','minutes')+'</span><input name="seconds" type="number" min="0" max="86400" step="1" aria-label="秒" value="'+esc(d.seconds)+'"><span>'+tr('秒','seconds')+'</span><button type="button" data-intro-convert52>'+tr('换算分秒','Normalize')+'</button></div><small>'+tr('可直接输入 90 秒，点击换算即为 1 分 30 秒。','For example, normalize 90 seconds to 1 minute 30 seconds.')+'</small></label><label class="field"><span>'+tr('备注（选填）','Notes (optional)')+'</span><input name="note" maxlength="2000" value="'+esc(d.note)+'"></label><label class="field"><span class="intro-body-label52">'+tr('正文 *','Script *')+'<output id="introCount52">'+count.count+' '+count.unit+'</output></span><textarea name="body" required maxlength="100000" rows="12" placeholder="在这里撰写你的自我介绍…">'+esc(d.body)+'</textarea><small>'+tr('中文字数 / 英文词数均不含标点符号。','Punctuation is excluded from character and word counts.')+'</small></label><div class="actions"><button class="primary" type="submit">'+tr('保存自我介绍','Save introduction')+'</button><button type="button" data-intro-cancel52>'+tr('取消','Cancel')+'</button></div><p id="introError52" role="alert"></p></form></section>';
}
function introductionDetail61(item){
  const clock=introductionClock52(item.id,item.durationSeconds),count=introductionCount52(item.body,item.language);
  return '<header class="page-head"><div><h1>'+esc(introductionLabel52(item))+'</h1><p>'+
    esc(item.language)+' · '+introDurationLabel61(item)+' · '+count.count+' '+count.unit+'</p></div>'+
    '<div class="actions" data-intro-actions61></div></header><div class="intro-review52"><article class="panel">'+
    introFontControl541()+'<p id="introScript541" class="intro-script52" style="font-size:'+introFontSize541+'px">'+esc(item.body)+'</p>'+
    (item.note?'<p class="intro-note61">'+esc(item.note)+'</p>':'')+'</article><aside class="panel intro-timer52">'+
    '<h2>'+tr('朗读计时','Rehearsal timer')+'</h2><output id="introClock52" class="'+(clock.overtime?'overtime':'')+'">'+
    introClockText52(clock)+'</output><p id="introTimerStatus52"></p><div class="actions">'+
    '<button class="qc-button qc-button--primary" data-intro-timer52="toggle">'+tr(clock.running?'暂停':'开始 / 继续',clock.running?'Pause':'Start / resume')+'</button>'+
    '<button class="qc-button" data-intro-timer52="reset">'+tr('重置','Reset')+'</button></div></aside></div>';
}
function introductionsPage52(route=ctx.state.route){
  const item=introductionForRoute61(route);
  const list=route==='self-introductions';
  let body;
  if(introEditingRoute61===route&&(list||item)){
    body='<header class="page-head"><h1>'+esc(list?tr('自我介绍汇总','Self introductions'):introductionLabel52(item))+'</h1></header>'+introForm52();
  }else if(item)body=introductionDetail61(item);
  else if(list)body='<header class="page-head"><h1>'+tr('自我介绍汇总','Self introductions')+'</h1></header><div data-intro-list61></div>';
  else body='<header class="page-head"><h1>'+tr('未找到此版本','Introduction not found')+'</h1></header><button data-go3="self-introductions">'+tr('查看全部版本','View all versions')+'</button>';
  return '<div class="introductions52 qc-scope">'+body+'</div>';
}
function updateIntroClock52(){
  const item=introductionForRoute61(),out=$('#introClock52');if(!item||!out)return;
  const clock=introductionClock52(item.id,item.durationSeconds);out.textContent=introClockText52(clock);out.classList.toggle('overtime',clock.overtime);
  $('#introTimerStatus52').textContent=clock.overtime?tr('已超出 ','Overtime: ')+clock.seconds+tr(' 秒',' seconds'):tr('剩余 ','Remaining: ')+clock.seconds+tr(' 秒',' seconds');
  $('[data-intro-timer52="toggle"]').textContent=tr(clock.running?'暂停':'开始 / 继续',clock.running?'Pause':'Start / resume');
}
async function copyIntroduction61(item){
  try{
    await navigator.clipboard.writeText(item.body);
  }catch{
    const active=document.activeElement, input=document.createElement('textarea');
    input.readOnly=true;input.value=item.body;input.style.position='fixed';input.style.opacity='0';
    document.body.append(input);input.focus();input.select();
    let copied=false;
    try{copied=document.execCommand('copy');}catch{}
    finally{input.remove();active?.focus();}
    if(!copied){toast(tr('无法复制，请选择正文手动复制。','Copy failed. Select the script and copy it manually.'));return;}
  }
  toast(tr('正文已复制','Script copied'));
}
async function removeIntroduction61(item){
  if(!await confirmAction(tr('删除此版本？','Delete this version?'),introductionLabel52(item),tr('删除','Delete'),{danger:true}))return;
  ctx.state.introductions=ctx.state.introductions.filter(row=>row.id!==item.id);
  introTimers52.delete(item.id);
  if(ctx.state.introductionDraft.id===item.id)ctx.state.introductionDraft=blankIntroduction52();
  if(introEditingRoute61===introductionRoute61(item.id))introEditingRoute61='';
  changed(false);
  if(ctx.state.route===introductionRoute61(item.id))await go3('self-introductions');
}
function bindIntroductionList61(root){
  const add=qcButton({label:tr('新增版本','New version'),variant:'primary',icon:'plus',onClick:()=>{
    startIntroduction52();render();$('#introductionForm52 [name="title"]')?.focus();
  }});
  add.dataset.introNew52='';
  const rows=ctx.state.introductions.map(item=>{
    const route=introductionRoute61(item.id);
    const row=qcRow({title:introductionLabel52(item),note:item.language+' · '+introDurationLabel61(item),icon:'content',
      href:'#route='+encodeURIComponent(route),onNavigate:()=>go3(route)});
    row.dataset.introOpen52=item.id;
    return row;
  });
  root.append(qcGroup({title:tr('文稿版本','Script versions'),actions:[add],rows}));
  if(!rows.length)root.append(qcEmpty({title:tr('还没有自我介绍','No introductions yet')}));
}
function bindIntroductionActions61(root,item){
  const edit=qcButton({label:tr('编辑','Edit'),variant:'primary',icon:'edit',onClick:()=>{
    if(ctx.state.introductionDraft.id!==item.id){
      ctx.state.introductionDraft={...item,minutes:String(Math.floor(item.durationSeconds/60)),seconds:String(item.durationSeconds%60)};
    }
    introEditingRoute61=ctx.state.route;changed();$('#introductionForm52 [name="title"]')?.focus();
  }});
  edit.dataset.introEdit52=item.id;
  introMenu61=qcMenu({label:tr('更多操作','More actions'),items:[
    {label:tr('复制正文','Copy script'),onSelect:()=>copyIntroduction61(item)},
    {label:tr('删除版本','Delete version'),danger:true,onSelect:()=>removeIntroduction61(item)}
  ]});
  root.append(edit,introMenu61.element);
}
function bindIntroductions52(){
  const fontSlider=$('#introFontSize541');
  if(fontSlider){
    fontSlider.oninput=()=>{
      introFontSize541=Number(fontSlider.value);
      $('#introScript541').style.fontSize=introFontSize541+'px';
      $('#introFontValue541').textContent=introFontSize541+' px';
      fontSlider.style.setProperty('--intro-fill541',((introFontSize541-14)/18*100)+'%');
      fontSlider.setAttribute('aria-valuetext',introFontSize541+' '+tr('像素','pixels'));
    };
    fontSlider.onchange=()=>{try{localStorage.setItem('qicheng.introductionFontSize',String(introFontSize541));}catch{}};
  }
  clearInterval(introInterval52);introInterval52=null;
  introMenu61?.destroy();introMenu61=null;
  const list=$('[data-intro-list61]'),actions=$('[data-intro-actions61]'),item=introductionForRoute61();
  if(list)bindIntroductionList61(list);
  if(actions&&item)bindIntroductionActions61(actions,item);
  const cancel=$('[data-intro-cancel52]');if(cancel)cancel.onclick=()=>{introEditingRoute61='';render();};
  const form=$('#introductionForm52');if(form){
    form.oninput=()=>{for(const name of ['title','language','minutes','seconds','note','body'])ctx.state.introductionDraft[name]=form.elements[name].value;const count=introductionCount52(form.elements.body.value,form.elements.language.value);$('#introCount52').textContent=count.count+' '+count.unit;scheduleSave();};
    $('[data-intro-convert52]').onclick=()=>{const d=ctx.state.introductionDraft,total=introductionDuration52(d.minutes,d.seconds);if(!Number.isFinite(total)||total<1||total>86400)return toast('请填写 1 秒至 24 小时的有效时长');d.minutes=String(Math.floor(total/60));d.seconds=String(total%60);form.elements.minutes.value=d.minutes;form.elements.seconds.value=d.seconds;scheduleSave();};
    form.onsubmit=async event=>{
      event.preventDefault();
      const d=ctx.state.introductionDraft,durationSeconds=introductionDuration52(d.minutes,d.seconds);
      if(!d.language.trim()||!d.body.trim()||!Number.isFinite(durationSeconds)||durationSeconds<1||durationSeconds>86400){
        $('#introError52').textContent=tr('请填写语言、正文及有效时长（至少 1 秒）。','Enter a language, a script and a duration of at least 1 second.');
        return;
      }
      if(!d.id&&ctx.state.introductions.length>=1000)return toast(tr('最多保存 1000 个版本','Up to 1,000 versions can be kept.'));
      const item={id:d.id||uid(),title:d.title.trim(),language:d.language.trim(),durationSeconds,note:d.note.trim(),body:d.body,updatedAt:new Date().toISOString()};
      const index=ctx.state.introductions.findIndex(row=>row.id===item.id);
      if(index<0)ctx.state.introductions.unshift(item);else ctx.state.introductions[index]=item;
      introTimers52.delete(item.id);ctx.state.introductionDraft=blankIntroduction52();introEditingRoute61='';
      changed(false);
      const destination=introductionRoute61(item.id);
      if(ctx.state.route===destination)render();else await go3(destination);
      toast(tr('自我介绍已收录','Introduction saved'));
    };
  }
  $$('[data-intro-timer52]').forEach(button=>button.onclick=()=>{
    if(item){introductionTimerAction52(item,button.dataset.introTimer52);updateIntroClock52();}
  });
  if($('#introClock52')){updateIntroClock52();introInterval52=setInterval(updateIntroClock52,200);}
}
function introductionPicker52(target){
  const items=ctx.state.introductions;
  return '<div class="statement-import52"><select data-intro-choice52="'+target+'" aria-label="选择自我介绍版本"><option value="">'+tr('选择任意自我介绍版本','Choose an introduction')+'</option>'+items.map(x=>'<option value="'+esc(x.id)+'">'+esc(introductionLabel52(x))+' · '+esc(x.language)+'</option>').join('')+'</select><button type="button" data-intro-import52="'+target+'">'+tr('从自我介绍导入','Import introduction')+'</button></div>';
}
function bindIntroductionImports52(){
  $$('[data-intro-import52]').forEach(b=>b.onclick=async()=>{const target=b.dataset.introImport52,selected=$('[data-intro-choice52="'+target+'"]').value,item=ctx.state.introductions.find(x=>x.id===selected);if(!item)return toast('请先选择一个自我介绍版本');if(ctx.state.statement[target]&&!await confirmAction('替换当前个人陈述？','将复制所选自我介绍正文。原自我介绍版本会保留。','替换'))return;ctx.state.statement[target]=item.body;if(target==='other')ctx.state.statement.otherLanguage=item.language;changed();toast('已导入，可继续修改');});
}
export {introductionsPage52,bindIntroductions52,introductionPicker52,bindIntroductionImports52,introductionCount52,introductionDuration52,introductionClock52,introductionTimerAction52,blankIntroduction52,startIntroduction52,resetIntroductions52,introductionForRoute61,introductionRoute61,introductionLabel52};
