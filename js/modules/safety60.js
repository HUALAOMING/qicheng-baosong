import {downloadRaw60} from '../safety60-rescue.js';
import {ctx} from '../state.js';
import {tr,esc,download} from '../utils/helpers.js';
import {confirmAction} from '../app.js';
import {saveAllLocal,verifyBackup521} from '../backup.js';
import {captureBackup60,createSnapshot60,readSnapshot60,verifyEnvelope60,safetyStatus60,folderState60,readFolderBackup60,syncFolder60,safetyPut60,safetyRead60,safetyHash60} from '../safety60.js';
import {planRecovery60,commitRecovery60,validateRecords60} from '../safety60-merge.js';

function renderSafety60(){
 return '<section class="settings-section" id="storageCenter60"><button type="button" data-go3="settings">'+tr('返回设置','Back to settings')+'</button><h1>'+tr('数据与存储','Data and storage')+'</h1><p>'+tr('工作区编辑请先保存进度。这里备份已提交的资料、附件、学习记录和规划。','Save workspace edits first. Backups include committed documents, originals, study history and plans.')+'</p><dl data-health60 class="transfer-times"></dl><p data-notice60 role="status" class="hint"></p><div class="actions">'+
 (typeof globalThis.showDirectoryPicker==='function'&&globalThis.navigator?.locks?'<button data-safe-action="choose">'+tr('选择或更换文件夹','Connect a folder')+'</button><button data-safe-action="recover">'+tr('恢复已有数据','Recover a folder')+'</button><button data-safe-action="sync">'+tr('立即同步','Sync now')+'</button>':'<p>'+tr('当前浏览器可使用完整 JSON 与系统文件选择器备份和恢复。','Use a complete JSON backup and your system file picker on this browser.')+'</p>')+
 '<button data-safe-action="export">'+tr('导出完整 JSON','Export complete JSON')+'</button><button hidden data-safe-action="share">'+tr('分享完整 JSON','Share full JSON')+'</button><label class="field">'+tr('比较并导入 JSON','Compare and import JSON')+'<input data-file60 type="file" accept=".json,application/json"></label><button data-safe-action="check">'+tr('检查完整性','Check integrity')+'</button><button data-safe-action="snapshot">'+tr('创建历史快照','Create snapshot')+'</button></div><div data-versions60></div><div data-diff60></div><h2>'+tr('本机历史快照','Local snapshots')+'</h2><p class="hint">'+tr('保留最近 12 份。清除站点数据会一并清除本机快照。','The latest 12 are retained. Clearing site data also removes local snapshots.')+'</p><div data-history60></div><button data-safe-action="raw" hidden>导出启动修复前的原库</button></section>';
}
function safetyBrief60(value){
 if(value===undefined)return tr('此端无记录','Absent');
 if(value?.deleted)return tr('删除标记','Deleted');
 const text=JSON.stringify(value,(key,v)=>key==='data'&&typeof v==='string'&&v.startsWith('data:')?'[附件原件]':v,1);
 return text;
}
function bindSafety60(){
 const host=document.getElementById('storageCenter60');if(!host)return;
 const ui=s=>host.querySelector(s),note=m=>ui('[data-notice60]').textContent=m;
 let shareFile=null;
 let plan=null,folder=null,versions=[],selection={modules:{},rows:{}},busy=false,page=0,latestHealth='';
 async function refresh(){
  const s=await safetyStatus60(),downloaded=await safetyRead60('download'),none=tr('尚无记录','None');
  const fields=[
   [tr('浏览器数据库','Browser database'),ctx.saveError?'保存失败':ctx.dirty301?'工作区待保存':'已保存至浏览器'],
   [tr('文件夹','Folder'),s.link?.name||tr('未连接','Disconnected')],
   [tr('访问权限','Permission'),s.permission],[tr('外部同步','External sync'),s.link?.suspended?'已暂停，重新选择目录后恢复':s.error||(!s.link?'未连接':s.pending?'存在未同步更改':'已同步至外部文件夹')],
   [tr('待同步提交数','Pending commits'),s.pending],[tr('上次目录保存成功','Verified folder write'),s.link?.at?new Date(s.link.at).toLocaleString():none],
   [tr('最近确认的外部完整备份','Latest confirmed external backup'),[s.link?.at,downloaded?.confirmed?downloaded.at:null].filter(Boolean).sort().at(-1)||none],
   [tr('完整 JSON 文件','Full JSON file'),downloaded?new Date(downloaded.at).toLocaleString()+(downloaded.confirmed?' · 已确认留存':' · 已生成，待确认留存'):none],
   [tr('数据版本','Data version'),'6.0 · JSON v4 · IndexedDB v2'],[tr('健康检查','Health check'),latestHealth||tr('尚未检查','Not checked')]];
  ui('[data-health60]').innerHTML=fields.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(String(v))+'</dd></div>').join('');
  if(downloaded&&!downloaded.confirmed){
   const cell=ui('[data-health60]').children[7]?.querySelector('dd');
   if(cell)cell.insertAdjacentHTML('beforeend',' <button data-safe-action="confirm-download">确认文件已留存</button>');
  }
  ui('[data-history60]').innerHTML=s.snapshots.map(s=>'<p><button data-local-snapshot60="'+esc(s.id)+'">'+esc(new Date(s.createdAt).toLocaleString()+' · '+s.reason)+'</button></p>').join('')||
   '<p>'+tr('还没有快照','No snapshots yet')+'</p>';
  ui('[data-safe-action="raw"]').hidden=!await safetyRead60('last-rescue');
  const btn=ui('[data-safe-action="sync"]');if(btn)btn.disabled=!s.link||s.link.suspended;
 }
 function cancel(){
  plan=null;folder=null;versions=[];ui('[data-diff60]').replaceChildren();ui('[data-versions60]').replaceChildren();
 }
 function showVersions(){
  ui('[data-versions60]').innerHTML='<h2>'+tr('外部历史版本','Folder history')+'</h2><p>'+tr('选择要校验和比较的版本。最新版本损坏时，可以选择更早的一份。','Choose a version to verify and compare. If the newest is damaged, select an earlier version.')+'</p><label class="field">'+tr('版本','Version')+'<select data-version60>'+versions.map(v=>'<option value="'+esc(v)+'">'+esc(v.slice(8,25).replace(/^(....)(..)(..)(..)(..)(..)(...)/,'$1-$2-$3 $4:$5:$6.$7 UTC'))+'</option>').join('')+'</select></label><div class="actions"><button data-safe-action="compare">'+tr('校验并比较','Verify and compare')+'</button><button data-safe-action="cancel">'+tr('取消','Cancel')+'</button></div>';
 }
 function selected(row){
  const mode=selection.modules[row.module]||selection.defaultMode||'merge';return selection.rows[row.id]||(mode==='merge'?(row.type==='new'?'incoming':'local'):mode);
 }
 function showDiff(){
  const area=ui('[data-diff60]'),{incoming,diff}=plan,modules=[...new Set(diff.changes.map(r=>r.module))];
  const count=t=>diff.changes.filter(r=>r.type===t).length;
  const writes=diff.changes.filter(r=>selected(r)==='incoming'),removed=writes.filter(r=>r.incoming===undefined||r.incoming?.deleted).length;
  const opts=(items,pick)=>items.map(([v,t])=>'<option value="'+v+'" '+(v===pick?'selected':'')+'>'+esc(t)+'</option>').join('');
  const modeOpts=[['merge','合并双方'],['local','保留本机模块'],['incoming','使用导入模块（移除本机独有项）']];
  area.innerHTML='<h2>'+tr('恢复预览','Recovery preview')+'</h2><p>'+esc(new Date(incoming.createdAt).toLocaleString())+' · JSON v'+incoming.backupVersion+' · '+Object.keys(incoming.records).length+' 条数据库记录 · '+modules.length+' 个差异模块</p><div class="actions"><button data-safe-action="all-incoming">完整恢复导入版本</button><button data-safe-action="reset-merge">回到安全合并</button></div><p>新增 '+count('new')+' · 冲突 '+(count('conflict')+count('delete'))+' · 本机独有 '+count('local')+'</p><div class="fields">'+modules.map((m,i)=>'<label class="field">'+esc(m)+'<select data-module60="'+i+'">'+opts(modeOpts,selection.modules[m]||selection.defaultMode||'merge')+'</select></label>').join('')+'</div>'+
  diff.changes.slice(page*20,page*20+20).map((r,i)=>'<details><summary>'+esc(r.path.join(' / '))+' · '+esc(({new:'新增',local:'本机独有',conflict:'内容不同',delete:'导入删除标记'})[r.type])+'</summary><label class="field">采用版本<select data-row60="'+(page*20+i)+'">'+opts([['local','保留本机'],['incoming','使用导入']],selected(r))+'</select></label><b>本机</b><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(safetyBrief60(r.local))+'</pre><b>导入</b><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(safetyBrief60(r.incoming))+'</pre></details>').join('')+
  '<div class="actions">'+(page?'<button data-safe-action="prev">上一页</button>':'')+((page+1)*20<diff.changes.length?'<button data-safe-action="next">下一页</button>':'')+'</div><p role="status">将采用 '+writes.length+' 项导入差异，其中删除 '+removed+' 项，覆盖 '+writes.filter(r=>r.local!==undefined&&r.incoming!==undefined&&!r.incoming?.deleted).length+' 项。</p><div class="actions"><button class="primary" data-safe-action="apply">确认所选结果</button><button data-safe-action="cancel">取消</button></div>';
  area.onchange=e=>{
   const module=e.target.dataset.module60,row=e.target.dataset.row60;
   if(module!==undefined){const m=modules[Number(module)];selection.modules[m]=e.target.value;for(const r of diff.changes)if(r.module===m)delete selection.rows[r.id];}
   if(row!==undefined)selection.rows[diff.changes[Number(row)].id]=e.target.value;
   showDiff();
  };
 }
 async function preview(file){
  plan=null;ui('[data-diff60]').replaceChildren();plan=await planRecovery60(file);
  page=0;selection={modules:Object.create(null),rows:Object.create(null)};showDiff();note('校验通过，请比较并确认。');
 }
 const run=async fn=>{
  if(busy)return;busy=true;host.setAttribute('aria-busy','true');
  try{await fn();}catch(e){if(e.name!=='AbortError')note(e.message);}finally{busy=false;host.removeAttribute('aria-busy');await refresh().catch(e=>note(e.message));}
 };
 host.onclick=e=>{
  const button=e.target.closest('button');if(!button)return;
  run(async()=>{
   if(button.dataset.localSnapshot60){cancel();note('正在校验本机快照…');await preview(await readSnapshot60(button.dataset.localSnapshot60));return;}
   const action=button.dataset.safeAction;
   if(action==='raw')await downloadRaw60();
   if(action==='cancel'){cancel();note('已取消。');}
   if(action==='all-incoming'||action==='reset-merge'){
    selection={modules:Object.create(null),rows:Object.create(null),defaultMode:action==='all-incoming'?'incoming':'merge'};page=0;showDiff();
   }
   if(action==='prev'||action==='next'){page+=action==='next'?1:-1;showDiff();}
   if(action==='confirm-download'){const last=await safetyRead60('download');if(last)await safetyPut60('download',{...last,confirmed:true});note('已记录文件留存确认。');}
   if(action==='snapshot'){await saveAllLocal();await createSnapshot60('手动快照');note('快照已校验并保存。');}
   if(action==='check'){
    note('正在检查数据库与最近的外部版本…');
    try{const backup=await captureBackup60();await verifyEnvelope60(backup);validateRecords60(backup.records);
     const s=await safetyStatus60();if(s.link){const names=(await folderState60(s.link.handle)).versions;if(!names.length)throw new Error('未找到有效版本');validateRecords60((await readFolderBackup60(s.link.handle,names[0])).records);}
     latestHealth='通过 · '+new Date().toLocaleString();note('完整性检查通过。');
    }catch(e){latestHealth='失败 · '+e.message;throw e;}
   }
   if(action==='export'){
    await saveAllLocal();const backup=await captureBackup60('手动完整备份');
    await verifyEnvelope60(backup);validateRecords60(backup.records);
    const name='Qicheng_Full_'+backup.id+'.json',content=JSON.stringify(backup);
    download(content,'application/json',name);
    if(typeof File==='function' && navigator.share && navigator.canShare){
     const file=new File([content],name,{type:'application/json'});
     shareFile=navigator.canShare({files:[file]})?file:null;
     ui('[data-safe-action="share"]').hidden=!shareFile;
    }
    await safetyPut60('download',{at:backup.createdAt,confirmed:false});note('文件已生成。请完成下载，或使用系统分享保存到“文件”。');
   }
   if(action==='share'&&shareFile){
    await navigator.share({files:[shareFile]});
    note(tr('请在确认文件已留存后登记备份时间。','Confirm the backup after checking that the file was retained.'));
   }
   if(action==='choose'||action==='recover'){
    const target=await showDirectoryPicker({mode:'readwrite',id:'qicheng-data'});
    if(await target.requestPermission({mode:'readwrite'})!=='granted')throw new Error('没有文件夹读写权限。');
    cancel();const state=await folderState60(target);folder=target;versions=state.versions;
    if(versions.length){showVersions();note('发现已有启程数据，请先比较。');return;}
    if(action==='recover'||state.occupied&&!state.partial)throw new Error('未找到已提交版本。保留原文件，请选择其他文件夹或 JSON。');
    if(!await confirmAction('使用此文件夹？','将把本机资料完整写入 '+target.name+'，验证后切换同步位置。','迁移并验证',{danger:false})){cancel();return;}
    await saveAllLocal();await createSnapshot60('切换目录前');note('正在迁移并校验…');await syncFolder60(target,[]);cancel();note('已验证并连接新文件夹。');
   }
   if(action==='sync'){
    const link=(await safetyStatus60()).link;
    if(await link.handle.requestPermission({mode:'readwrite'})!=='granted')throw new Error('文件夹未授权。');
    await saveAllLocal();note('正在同步并校验…');await syncFolder60();note('外部版本已验证。');
   }
   if(action==='compare')await preview(await readFolderBackup60(folder,ui('[data-version60]').value));
   if(action==='apply'){
    if(!await confirmAction('应用预览中的差异？','将先保存本机保护快照，再提交所选差异。'+(folder?'随后会把合并结果写入所选目录并重新连接。':''),'确认恢复'))return;
    note('正在创建保护快照和恢复…');await commitRecovery60(plan,selection);
    try{if(folder)await syncFolder60(folder,versions);}
    catch(e){await safetyPut60('postRestore','本机已恢复；目录连接未完成：'+e.message);}
    location.reload();
   }
  });
 };
 ui('[data-file60]').onchange=e=>run(async()=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  cancel();note('正在校验备份…');const raw=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
  if(raw.backupVersion===4){await preview(raw);return;}
  const {backup,draft}=await verifyBackup521(raw);
  const payload={app:'Qicheng',backupVersion:4,createdAt:backup.createdAt,id:crypto.randomUUID(),reason:'旧版完整 JSON',clock:0,records:{...backup.data,current:draft}};
  await preview({...payload,sha256:await safetyHash60(JSON.stringify(payload))});
 });
 const updateStatus=()=>{if(!host.isConnected){globalThis.removeEventListener?.('qicheng-safety60',updateStatus);return;}if(!busy)refresh().catch(e=>note(e.message));};
 globalThis.addEventListener?.('qicheng-safety60',updateStatus);
 refresh().then(async()=>{const message=await safetyRead60('postRestore');if(message){note(message);await safetyPut60('postRestore','');}}).catch(e=>note(e.message));
}
export {renderSafety60,bindSafety60};
