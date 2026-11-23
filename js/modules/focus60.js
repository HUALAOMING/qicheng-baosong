import { list60, get60, put60, batch60 } from '../workbench-data60.js';
import { storage } from '../storage.js';
import { ctx } from '../state.js';
import { confirmAction } from '../app.js';
import { esc, tr, uid, toast } from '../utils/helpers.js';
import { defaultFocus60, durationFocus60, elapsedFocus60, clockFaultFocus60, startPhaseFocus60, pausePhaseFocus60, finishPhaseFocus60, legacyFocus60 } from '../focus-model60.js';
import { taskDate60, shiftTaskDate60 } from '../task-model60.js';

let focusState60=null,focusTasks60=[],focusHistory60=[],focusTimer60=null,focusFrame60=null,focusChannel60=null,focusBound60=false,focusWorking60=false,focusAudio60,focusMessage60='',focusLoad60=null;
function phaseLabelFocus60(s){
  if(s.phase==='short')return tr('短休息','Short break');
  if(s.phase==='long')return tr('长休息','Long break');
  return s.mode==='stopwatch'?tr('正向计时','Stopwatch'):s.mode==='countdown'?tr('自由倒计时','Countdown'):tr('番茄专注','Pomodoro');
}
function displayFocus60(ms) {
  const seconds=Math.max(0,Math.ceil(ms/1000)),parts=[Math.floor(seconds/60)%60,seconds%60];
  if(seconds>=3600)parts.unshift(Math.floor(seconds/3600));
  return parts.map(n=>String(n).padStart(2,'0')).join(':');
}
async function readFocus60() {
  const saved=await get60('focusState','active');
  if(saved)return saved;
  const previous=await storage.get('settings:timer53');
  if(!previous)return defaultFocus60();
  const migrated=legacyFocus60(previous,Date.now(),uid());
  try{return await put60('focusState',migrated,0);}
  catch(error){const concurrent=await get60('focusState','active');if(concurrent)return concurrent;throw error;}
}
async function loadFocus60(){
  if(!focusLoad60)focusLoad60=readFocus60().then(s=>focusState60=s).finally(()=>{focusLoad60=null;});
  return focusLoad60;
}
function prepareAudioFocus60(){
  if(focusAudio60?.state==='running')return;
  try{
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Audio)return;
    focusAudio60 ||= new Audio();
    focusAudio60.resume().catch(()=>{});
  }catch{}
}
function remindFocus60(s){
  focusMessage60=s.phase==='focus'?tr('本段专注已结束。','Focus interval complete.'):tr('休息结束。','Break complete.');
  toast(focusMessage60);
  if(s.sound && focusAudio60?.state==='running') {
    try{
      const tone=focusAudio60.createOscillator(), volume=focusAudio60.createGain(),now=focusAudio60.currentTime;
      tone.frequency.value=523.25;volume.gain.setValueAtTime(.001,now);volume.gain.exponentialRampToValueAtTime(.08,now+.05);volume.gain.exponentialRampToValueAtTime(.001,now+.5);
      tone.connect(volume);volume.connect(focusAudio60.destination);tone.start(now);tone.stop(now+.5);
    }catch{}
  }
  if(s.notify&&globalThis.Notification?.permission==='granted'){
    try{new Notification('启程 · '+focusMessage60,{tag:'qicheng-focus-'+s.sessionId});}catch{}
  }
}
async function saveFocus60(before,next,session=null) {
  const changes=[{collection:'focusState',record:next,expectedRev:before.rev}];
  if(session)changes.push({collection:'focusSessions',record:session,expectedRev:0});
  const [saved]=await batch60(changes);
  focusState60=saved;
  if(session)focusHistory60=[session,...focusHistory60.filter(s=>s.id!==session.id)];
  focusChannel60?.postMessage('changed');
}
async function endFocus60(s,now,normal) {
  const {next,session}=finishPhaseFocus60(s,now,normal,uid());
  await saveFocus60(s,next,session);
  if(normal)remindFocus60(s);
}
async function reconcileFocus60(){
  const s=focusState60,now=Date.now();
  if(!s||s.status!=='running')return false;
  if(clockFaultFocus60(s,now)){
    await saveFocus60(s,{...s,status:'paused',anchor:null});
    focusMessage60=tr('设备时间异常，计时已暂停。请核对后继续。','The clock changed unexpectedly. Review the paused timer before continuing.');
  }else if(elapsedFocus60(s,now)>=durationFocus60(s))await endFocus60(s,now,true);
  else return false;
  return true;
}
function paintFocus60(){
  const s=focusState60;
  if(!s)return;
  const host=document.querySelector('#focus60');
  const configured=host?.querySelector('[data-focus-form60]')?.elements;
  const canPreview=configured&&s.status==='ready'&&s.phase==='focus';
  const preview=canPreview?{...s,mode:configured.mode.value,focusMs:configured.focus.validity.valid?Math.round(Number(configured.focus.value)*60000):s.focusMs}:s;
  const elapsed=elapsedFocus60(s,Date.now()), duration=durationFocus60(preview);
  const finite=Number.isFinite(duration);
  const digits=displayFocus60(finite?duration-elapsed:Math.floor(elapsed/1000)*1000);
  const dial=host?.querySelector('[data-focus-dial60]');
  if(dial){
    const arc=dial.querySelector('[data-focus-arc60]');
    // A stopwatch has no completion point. Its dial traces the seconds of each minute.
    const percent=100*(finite?elapsed/duration:(elapsed%60000)/60000);
    arc.setAttribute('stroke-dashoffset',String(100-percent));
    arc.style.visibility=percent>0?'visible':'hidden';
    const meter=dial.querySelector('[data-focus-meter60]');
    if(finite){
      if(!meter.hasAttribute('role')){
        meter.removeAttribute('aria-hidden');
        meter.setAttribute('role','progressbar');
      }
      const whole=String(Math.round(percent));
      if(meter.getAttribute('aria-valuenow')!==whole)meter.setAttribute('aria-valuenow',whole);
    }else if(meter.getAttribute('aria-hidden')!=='true'){
      meter.setAttribute('aria-hidden','true');
      meter.removeAttribute('role');
      meter.removeAttribute('aria-valuenow');
    }
    const timer=dial.querySelector('[data-focus-digits60]');
    if(timer.textContent!==digits)timer.textContent=digits;
    const rate=dial.querySelector('[data-focus-ring-rate60]');
    if(rate.hidden!==finite)rate.hidden=finite;
  }
  const storedDuration=durationFocus60(s);
  const storedDigits=displayFocus60(Number.isFinite(storedDuration)?storedDuration-elapsed:Math.floor(elapsed/1000)*1000);
  for(const clock of document.querySelectorAll('[data-focus-home-clock60]')){
    if(clock.textContent!==storedDigits)clock.textContent=storedDigits;
  }
  if(dial&&s.status==='running'&&!document.hidden&&focusFrame60===null&&
    typeof requestAnimationFrame==='function'&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
    focusFrame60=requestAnimationFrame(()=>{
      focusFrame60=null;
      paintFocus60();
    });
  }
}
function redrawFocus60(){
  const root=document.querySelector('#focus60');if(root){root.outerHTML=focusPage60();bindFocus60();}
  paintFocus60();
}
function scheduleFocus60(retry=0){
  clearTimeout(focusTimer60);paintFocus60();
  if(focusState60?.status!=='running')return;
  const remaining=durationFocus60(focusState60)-elapsedFocus60(focusState60,Date.now());
  const screen=!document.hidden && !!document.querySelector('#focus60,[data-focus-home-clock60]');
  focusTimer60=setTimeout(tickFocus60,retry||Math.max(30,Math.min(remaining,screen?500:60000)));
  focusTimer60.unref?.();
}
async function tickFocus60(){
  if(focusWorking60){scheduleFocus60(500);return;}
  focusWorking60=true;
  let retry=0;
  try{if(await reconcileFocus60())redrawFocus60();}
  catch(error){
    retry=3000;focusMessage60=error.message;
    try{await loadFocus60();}catch{}
    if(document.querySelector('#focus60'))redrawFocus60();
  }finally{focusWorking60=false;scheduleFocus60(retry);}
}
async function startFocusRuntime60(){
  if(!focusBound60){
    focusBound60=true;
    const resume=()=>{const revision=focusState60?.rev;loadFocus60().then(()=>{if(!document.hidden&&revision!==focusState60?.rev)redrawFocus60();scheduleFocus60();}).catch(error=>toast(error.message));};
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume();});
    if(typeof BroadcastChannel==='function' && globalThis.window?.addEventListener){
      focusChannel60=new BroadcastChannel('qicheng-focus60');
      focusChannel60.unref?.();
      focusChannel60.onmessage=resume;
    }
  }
  await loadFocus60();scheduleFocus60();
}
async function prepareFocus60(){
  await startFocusRuntime60();
  [focusTasks60,focusHistory60]=await Promise.all([list60('tasks'),list60('focusSessions')]);
  if(await reconcileFocus60())scheduleFocus60();
}
function optionFocus60(value,label,selected){return '<option value="'+esc(value)+'"'+(value===selected?' selected':'')+'>'+esc(label)+'</option>';}
function focusModeMarkup60(s,editable){
  const modes=[['pomodoro','番茄钟','Pomodoro'],['countdown','自由倒计时','Countdown'],['stopwatch','正向计时','Stopwatch']];
  return '<fieldset class="focus-mode60"'+(!editable?' disabled':'')+'><legend class="focus-visually-hidden60">'+tr('计时模式','Timer mode')+'</legend>'+
    '<div class="focus-mode-track60" data-focus-mode60="'+s.mode+'"><span class="focus-mode-thumb60" aria-hidden="true"></span>'+
    modes.map(([value,zh,en])=>'<label><input type="radio" name="mode" value="'+value+'"'+(s.mode===value?' checked':'')+'><span>'+tr(zh,en)+'</span></label>').join('')+
    '</div></fieldset>';
}
function focusPage60(){
  const s=focusState60||defaultFocus60(), ready=s.status==='ready', running=s.status==='running', isBreak=s.phase!=='focus';
  const editable=ready&&!isBreak;
  const selected=editable?(ctx.focusTaskSelection60??s.taskId):s.taskId;
  const units=(name,zh,en,value,max)=>'<label class="field"><span>'+tr(zh,en)+'</span><input name="'+name+'" type="number" step="any" min="0.0166666666" max="'+max+'" required value="'+esc(value)+'"></label>';
  const today=taskDate60(),week=shiftTaskDate60(today,-((new Date().getDay()+6)%7));
  const weekMs=focusHistory60.filter(x=>x.date>=week&&x.date<=today).reduce((n,x)=>n+x.durationMs,0);
  const todayMs=focusHistory60.filter(x=>x.date===today).reduce((n,x)=>n+x.durationMs,0);
  const task=focusTasks60.find(t=>t.id===selected);
  const status=ready?tr('待开始','Ready'):running?tr('进行中','Running'):tr('已暂停','Paused');
  const statusLine=isBreak?phaseLabelFocus60(s)+' · '+status:status;
  return '<section class="work-focus60" id="focus60"><h1>'+tr('专注计时','Focus timer')+'</h1><form data-focus-form60>'+
    '<div class="focus-stage60">'+focusModeMarkup60(s,editable)+
    '<div class="focus-dial60" data-focus-dial60><div class="focus-meter60" data-focus-meter60 aria-label="'+tr('本段进度','Interval progress')+'" aria-valuemin="0" aria-valuemax="100">'+
    '<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false"><circle class="focus-track60" cx="100" cy="100" r="91"></circle>'+
    '<circle class="focus-arc60" data-focus-arc60 cx="100" cy="100" r="91" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-90 100 100)"></circle></svg></div>'+
    '<div class="focus-dial-text60"><span class="focus-timer-state60">'+statusLine+'</span><strong role="timer" data-focus-digits60>00:00</strong>'+
    '<small class="hint" data-focus-ring-rate60 hidden>'+tr('每圈 1 分钟','1 minute per lap')+'</small></div></div>'+
    (task?'<p class="focus-task60">'+esc(task.title)+'</p>':'')+'<div class="actions ui-even-actions focus-controls60" style="--ui-action-columns:'+(ready&&!isBreak?1:3)+'"><button type="button" class="primary" data-focus-action60="'+(running?'pause':'start')+'">'+(running?tr('暂停','Pause'):!ready?tr('继续','Resume'):tr('开始','Start'))+'</button>'+
    (!ready&&!isBreak?'<button type="button" data-focus-action60="end">'+tr('结束并记录','Finish & record')+'</button>':'')+
    (isBreak?'<button type="button" data-focus-action60="skip">'+tr('跳过休息','Skip break')+'</button>':'')+
    (!ready||isBreak?'<button type="button" class="danger-button" data-focus-action60="reset">'+tr('重置','Reset')+'</button>':'')+'</div><p data-focus-status60 tabindex="-1" role="status">'+esc(focusMessage60)+'</p></div>'+
    '<fieldset class="focus-settings60"'+(!editable?' disabled':'')+'><legend>'+tr('本次设置','Session settings')+'</legend><div class="task-fields60">'+
    '<label class="field"><span>'+tr('关联任务','Linked task')+'</span><select name="taskId">'+optionFocus60('',tr('独立专注','No task'),selected)+focusTasks60.filter(t=>!t.retiredOn || t.id===selected).map(t=>optionFocus60(t.id,t.title,selected)).join('')+'</select></label>'+
    '<div data-timed-field60>'+units('focus','专注分钟','Focus minutes',s.focusMs/60000,5999.99)+'</div></div>'+
    '<div data-pomo-field60><div class="actions ui-even-actions focus-presets60"><button type="button" data-focus-preset60="25">25 / 5</button><button type="button" data-focus-preset60="50">50 / 10</button></div><div class="task-fields60">'+
    units('short','短休息分钟','Short break minutes',s.shortMs/60000,180)+units('long','长休息分钟','Long break minutes',s.longMs/60000,180)+
    '<label class="field"><span>'+tr('每几轮长休息','Intervals per long break')+'</span><input name="every" type="number" min="1" max="20" required value="'+esc(s.longEvery)+'"></label></div><label><input name="auto" type="checkbox"'+(s.autoNext?' checked':'')+'>'+tr('自动开始下一阶段','Auto-start next phase')+'</label></div>'+
    '<div class="focus-alerts60"><label><input name="sound" type="checkbox"'+(s.sound?' checked':'')+'>'+tr('提示音','Chime')+'</label><label><input name="notify" type="checkbox"'+(s.notify?' checked':'')+(!globalThis.Notification?' disabled':'')+'>'+tr('浏览器通知','Browser notification')+'</label></div>'+
    '<p class="hint">'+tr('关闭应用或系统暂停网页时，结束提示可能延迟到下次打开。','If the app is closed or suspended, alerts may appear when you reopen it.')+'</p><button type="submit">'+tr('保存设置','Save settings')+'</button></fieldset></form>'+
    '<footer class="focus-footer60"><span class="hint">'+tr('今日专注','Today')+' '+Math.floor(todayMs/60000)+' '+tr('分钟','min')+' · '+tr('本周','This week')+' '+Math.floor(weekMs/60000)+' '+tr('分钟','min')+'</span><button type="button" data-focus-return60>'+tr('返回每日任务','Back to tasks')+'</button></footer></section>';
}
function bindFocus60(){
  const root=document.querySelector('#focus60');if(!root)return;
  const form=root.querySelector('[data-focus-form60]');if(!form)return;
  const el=form.elements;
  const mode=()=>{
    const selected=el.mode.value;
    const pomodoro=form.querySelector('[data-pomo-field60]'),timed=form.querySelector('[data-timed-field60]');
    form.querySelector('[data-focus-mode60]').dataset.focusMode60=selected;
    pomodoro.hidden=selected!=='pomodoro';
    timed.hidden=selected==='stopwatch';
    for(const input of pomodoro.querySelectorAll('input'))input.disabled=pomodoro.hidden;
    el.focus.disabled=timed.hidden;
    paintFocus60();
  };
  mode();
  for(const radio of el.mode)radio.onchange=mode;
  el.focus.oninput=paintFocus60;
  for(const b of form.querySelectorAll('[data-focus-preset60]'))b.onclick=()=>{
    el.focus.value=b.dataset.focusPreset60;el.short.value=Number(el.focus.value)/5;paintFocus60();
  };
  el.sound.onchange=()=>{if(el.sound.checked)prepareAudioFocus60();};
  el.notify.onchange=async()=>{
    if(!el.notify.checked)return;
    try{el.notify.checked=await Notification.requestPermission()==='granted';}
    catch{el.notify.checked=false;}
    if(!el.notify.checked)root.querySelector('[data-focus-status60]').textContent=tr('未获得系统通知权限。','Notification permission is unavailable.');
  };
  const selectedSettings=()=>{
    if(!form.reportValidity())throw Error(tr('请核对时长与循环次数。','Check durations and interval count.'));
    const task=focusTasks60.find(t=>t.id===el.taskId.value && !t.retiredOn);
    return {mode:el.mode.value,taskId:task?.id||'',goalId:task?.goalId||'',focusMs:Math.round(Number(el.focus.value)*60000),shortMs:Math.round(Number(el.short.value)*60000),longMs:Math.round(Number(el.long.value)*60000),longEvery:Number(el.every.value),sound:el.sound.checked,notify:el.notify.checked,autoNext:el.auto.checked};
  };
  const command=async action=>{
    if(focusWorking60 || ctx.persistencePaused)return;
    focusWorking60=true;const before=focusState60;
    try{
      if(await reconcileFocus60()){redrawFocus60();return;}
      let next=before;
      if(action==='settings' || action==='start'&&before.status==='ready'&&before.phase==='focus'){
        const config=selectedSettings();
        next={...before,...config,round:config.mode===before.mode?before.round:0};
        if(next.sound)prepareAudioFocus60();
      }
      if(action==='end'||action==='reset'){
        const reset=action==='reset';
        const title=reset?tr('重置本轮计时？','Reset this interval?'):tr('结束并记录专注？','Finish and record this interval?');
        const detail=reset?tr('本轮未记录的时间将清零。已完成的历史记录会保留。','Unrecorded time in this interval will be discarded. Completed records will be kept.'):
          tr('本轮已经专注的时间将写入专注记录。','Elapsed time in this interval will be saved to your focus history.');
        const label=reset?tr('重置计时','Reset timer'):tr('结束并记录','Finish & record');
        if(!await confirmAction(title,detail,label,{danger:reset}))return;
        if(focusState60.rev!==before.rev){redrawFocus60();return;}
        if(await reconcileFocus60()){redrawFocus60();return;}
      }
      const now=Date.now();
      if(action==='start')next=startPhaseFocus60(next,now,uid());
      if(action==='pause')next=pausePhaseFocus60(before,now);
      if(action==='end' || action==='skip')await endFocus60(before,now,false);
      else{
        if(action==='reset')next={...before,status:'ready',phase:'focus',round:0,startedAt:null,anchor:null,bankedMs:0,sessionId:''};
        await saveFocus60(before,next);
      }
      ctx.focusTaskSelection60=undefined;focusMessage60=action==='end'?tr('本段有效时长已保存。','Elapsed focus time saved.'):action==='settings'?tr('设置已保存。','Settings saved.'):'';
      redrawFocus60();
    }catch(error){
      const message=document.querySelector('#focus60 [data-focus-status60]');
      if(message){message.textContent=error.message;message.focus();}else toast(error.message);
      try{await loadFocus60();}catch{}
    }finally{focusWorking60=false;scheduleFocus60();}
  };
  form.onsubmit=e=>{e.preventDefault();command('settings');};
  for(const button of root.querySelectorAll('[data-focus-action60]'))button.onclick=()=>command(button.dataset.focusAction60);
  root.querySelector('[data-focus-return60]').onclick=()=>window.ResumeStudio.go3('tasks60');
  scheduleFocus60();
}
function homeClockFocus60(){
  return '<article class="home-timer53 panel" data-home-timer53><h2>'+tr('专注计时','Focus timer')+'</h2><strong class="timer-value53" data-focus-home-clock60>—</strong><div class="actions"><button class="primary" data-go3="focus60">'+tr('进入专注','Open focus timer')+'</button></div></article>';
}
export { startFocusRuntime60, prepareFocus60, bindFocus60, focusPage60, homeClockFocus60, paintFocus60 };

