import {storage} from './storage.js';
import {ctx} from './state.js';
import {toast} from './utils/helpers.js';
import {homeClockFocus60,paintFocus60,startFocusRuntime60} from './modules/focus60.js';
const TIMER_KEY53='settings:timer53',timerDefault53=()=>({durationMs:25*60*1000,remainingMs:25*60*1000,deadline:null,running:false});
let timerState53=timerDefault53(),timerCommitted53=timerState53,timerLoaded53=false,timerLoading53=null,timerWrite53=Promise.resolve(),timerGeneration53=0;
function validateTimer53(value){if(!value||typeof value!=='object'||Array.isArray(value)||!Number.isInteger(value.durationMs)||value.durationMs<1000||value.durationMs>359999000||!Number.isFinite(value.remainingMs)||Math.abs(value.remainingMs)>31536000000||typeof value.running!=='boolean'||(value.running?(!Number.isFinite(value.deadline)||value.deadline<0):value.deadline!==null))throw new Error('计时器数据格式不正确。');return {...value};}
function timerRemaining53(state=timerState53,now=Date.now()){return state.running?state.deadline-now:state.remainingMs;}
function timerText53(ms){const negative=ms<0,seconds=negative?Math.floor(-ms/1000):Math.ceil(ms/1000),h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;return (negative?'+':'')+(h?String(h).padStart(2,'0')+':':'')+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');}
async function initializeTimer53(value){if(arguments.length){timerGeneration53++;timerState53=value?validateTimer53(value):timerDefault53();timerCommitted53=timerState53;timerLoaded53=true;paintFocus60();return;}if(timerLoaded53)return;if(!timerLoading53){const generation=timerGeneration53;timerLoading53=storage.get(TIMER_KEY53).then(record=>{if(generation!==timerGeneration53)return;timerState53=record?validateTimer53(record):timerDefault53();timerCommitted53=timerState53;timerLoaded53=true;}).finally(()=>{timerLoading53=null;});}await timerLoading53;}
function getTimerState53(){return {...timerState53};}
function waitForTimerWrites53(){return timerWrite53.catch(()=>{});}
function updateTimer53(next){if(ctx.persistencePaused)return Promise.reject(new Error('请等待数据操作完成后再设置计时器。'));const value=validateTimer53(next);timerState53=value;paintFocus60();const write=timerWrite53.catch(()=>{}).then(async()=>{await storage.set(TIMER_KEY53,value);timerCommitted53=value;}).catch(error=>{if(timerState53===value)timerState53=timerCommitted53;paintFocus60();throw error;});timerWrite53=write;return write;}
function timerCard53(){return homeClockFocus60();}
function bindTimer53(){startFocusRuntime60().then(paintFocus60).catch(error=>toast(error.message));}
export {getTimerState53,updateTimer53,TIMER_KEY53,timerCard53,bindTimer53,initializeTimer53,waitForTimerWrites53,validateTimer53,timerRemaining53,timerText53};
