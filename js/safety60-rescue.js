import {confirmDialog60} from './utils/confirm-dialog60.js';
import {storage} from './storage.js';
import {loadBuiltinData} from './data.js';
import {verifyBackup521} from './backup.js';
import {validateRecords60} from './safety60-merge.js';
import {safetyHash60,safetyPut60,safetyRead60,verifyEnvelope60,folderState60,readFolderBackup60} from './safety60.js';

async function protectRaw60(){
 // Projection can fail on a damaged legacy manifest or a missing attachment.
 // Preserve the actual rows and existing binary bytes before attempting repair.
 const raw=await storage.captureRaw(),clock=raw['@521:clock']||0,rows=[];
 for(const [key,value] of Object.entries(raw)){
  if(value instanceof Blob){
   const bytes=new Uint8Array(await value.arrayBuffer());let binary='';
   for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
   rows.push([key,'blob',{mime:value.type,base64:btoa(binary)}]);
  }else rows.push([key,'json',value]);
 }
 const body={rawVersion:1,createdAt:new Date().toISOString(),clock,rows};
 const sha256=await safetyHash60(JSON.stringify(body)),key='raw:'+sha256;
 await safetyPut60(key,{body,sha256});
 const copy=await safetyRead60(key);
 if(!copy||await safetyHash60(JSON.stringify(copy.body))!==sha256)throw new Error('原库保护副本写后校验失败。');
 await safetyPut60('last-rescue',key);
 return {key,clock};
}
async function downloadRaw60(){
 const key=await safetyRead60('last-rescue'),raw=key&&await safetyRead60(key);
 if(!raw||await safetyHash60(JSON.stringify(raw.body))!==raw.sha256)throw new Error('未找到已验证的原库保护副本。');
 const url=URL.createObjectURL(new Blob([JSON.stringify(raw)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='Qicheng-original-records-'+raw.sha256.slice(0,12)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function rescueReplace60(file,expectedClock){
 await verifyEnvelope60(file);validateRecords60(file.records);
 const {clock}=await protectRaw60();
 if(clock!==expectedClock)throw new Error('比较期间另一窗口已写入，请重新选择来源。');
 await storage.replaceAll(file.records,{expectedClock:clock,suspendFolder:true});
}
async function bindRescue60(panel){
 await loadBuiltinData();
 panel.innerHTML='<h2>启动修复</h2><p>从完整备份重建工作区。提交前会保存原库逐条记录与附件字节。修复完成后可在数据与存储导出原库保护副本。</p><label>选择完整 JSON<input type="file" accept=".json,application/json" data-rescue-file></label><div class="actions"><button data-rescue-folder>重新选择外部文件夹</button><button data-rescue-download>导出上次修复前的原库</button></div><label data-rescue-version-label hidden>选择外部版本<select data-rescue-version></select></label><div class="actions"><button data-rescue-inspect hidden>校验并预览</button><button data-rescue-apply hidden>完整恢复此版本</button><button data-rescue-cancel>取消</button></div><p data-rescue-notice role="status"></p>';
 const item=s=>panel.querySelector('[data-rescue-'+s+']'),note=text=>item('notice').textContent=text;
 let source,folder,clock,busy=false;
 const reset=()=>{source=null;item('apply').hidden=true;};
 const run=fn=>async()=>{if(busy)return;busy=true;try{await fn();}catch(e){if(e.name!=='AbortError')note(e.message);}finally{busy=false;}};
 const preview=async file=>{
  await verifyEnvelope60(file);validateRecords60(file.records);source=file;clock=(await storage.get('@521:clock'))||0;
  note('备份已校验 · '+new Date(file.createdAt).toLocaleString()+' · '+Object.keys(file.records).length+' 条记录 · '+(file.records.current?.assets?.length||0)+' 个附件。将完整替换故障工作区。');item('apply').hidden=false;
 };
 item('file').onchange=run(async()=>{
  reset();const input=item('file'),file=input.files[0];input.value='';if(!file)return;
  note('正在校验…');const raw=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
  if(raw.backupVersion===4){await preview(raw);return;}
  const {backup,draft}=await verifyBackup521(raw);
  const payload={app:'Qicheng',backupVersion:4,id:crypto.randomUUID(),createdAt:backup.createdAt,reason:'旧版恢复',clock:0,records:{...backup.data,current:draft}};
  await preview({...payload,sha256:await safetyHash60(JSON.stringify(payload))});
 });
 item('folder').hidden=typeof globalThis.showDirectoryPicker!=='function';
 item('folder').onclick=run(async()=>{
  reset();folder=await showDirectoryPicker({mode:'read',id:'qicheng-data'});
  const {versions}=await folderState60(folder),select=item('version');select.replaceChildren();
  item('version-label').hidden=item('inspect').hidden=!versions.length;
  for(const name of versions){const option=document.createElement('option');option.value=name;option.textContent=name.slice(8,25)+' UTC';select.append(option);}
  note(versions.length?'选择一个版本进行校验。':'目录中没有已提交的版本。');
 });
 item('version').onchange=reset;
 item('inspect').onclick=run(async()=>{reset();await preview(await readFolderBackup60(folder,item('version').value));});
 item('apply').onclick=run(async()=>{
  if(!source||!await confirmDialog60('完整替换故障工作区？','所选备份将替换当前工作区。提交前会保存并校验原库保护副本。','确认恢复',{danger:true}))return;
  note('正在保存原库并验证恢复文件…');await rescueReplace60(source,clock);location.reload();
 });
 item('download').hidden=!await safetyRead60('last-rescue');item('download').onclick=run(downloadRaw60);
 item('cancel').onclick=()=>panel.replaceChildren();
}
export {bindRescue60,rescueReplace60,downloadRaw60};
