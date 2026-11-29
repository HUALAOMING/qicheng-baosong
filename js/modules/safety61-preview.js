import {qcButton,qcChoice,qcDialog,qcDisclosure,qcField,qcGroup,qcStatus} from '../ui-components.js';
import {ctx} from '../state.js';
import {tr} from '../utils/helpers.js';
import {recoveryFormat61} from '../safety61-semantics.js';

function recoveryNode61(tag, text, className){
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(className)node.className=className;
  return node;
}
function recoveryHighlight61(a,b){
  if(a===b)return [a,'',''];
  let start=0, end=0, limit=Math.min(a.length,b.length);
  while(start<limit&&a[start]===b[start])start++;
  while(end<limit-start&&a[a.length-1-end]===b[b.length-1-end])end++;
  return [a.slice(0,start),a.slice(start,a.length-end),end?a.slice(-end):''];
}
function recoveryValueNode61(value,other,field,language){
  const formatted=recoveryFormat61(value,field,language);
  const node=recoveryNode61('p',undefined,'recovery-value61');
  const counterpart=recoveryFormat61(other,field,language);
  const parts=typeof value==='string'&&typeof other==='string'?[...recoveryHighlight61(formatted,counterpart)]:[formatted,'',''];
  node.append(document.createTextNode(parts[0]));
  if(parts[1])node.append(recoveryNode61('mark',parts[1]));
  node.append(document.createTextNode(parts[2]));
  return node;
}
function recoveryRaw61(value){
  if(value===undefined)return tr('此侧无记录','No record on this side');
  return JSON.stringify(value,(key,value)=>{
    if(key==='_assetBlobRef'||key==='_assetPreview')return undefined;
    if(typeof value==='string'&&['data','paperImage'].includes(key)&&/^data:[\w.+/-]*;base64,/.test(value))return tr('[原件字节，已隐藏]','[Original bytes hidden]');
    return value;
  },2);
}
function recoveryImpactLabel61(impact){
  return tr('预计新增 '+impact.added+' 项，覆盖 '+impact.overwritten+' 项，删除 '+impact.removed+' 项。',
    'Adds '+impact.added+', overwrites '+impact.overwritten+', and removes '+impact.removed+'.');
}
function showRecoveryPreview61(host,{diff,source,createdAt,integrity,allowReplacement=true,canApplyEmpty=false,onApply,onCancel,afterApply}){
  host.classList.add('qc-scope','recovery-preview61');
  const language=ctx.state?.uiLang==='en'?'en':'zh',rows=diff.describe(language);
  const typeLabels={
    new:tr('新增','New'),conflict:tr('内容冲突','Conflict'),
    local:tr('本机独有','Local only'),delete:tr('导入删除标记','Incoming deletion')
  };
  const technicalLabels={
    device:tr('设备专属设置，保留本机','Device preferences kept on this device'),
    revision:tr('内部修订信息，由应用管理','Internal revisions managed by the app'),
    cache:tr('索引和缓存，由应用重建','Indexes and caches managed by the app'),
    unknown:tr('未识别或旧版记录，默认按安全规则保留','Unknown or legacy record preserved by the safe defaults')
  };
  const safeChoices=[
    {value:'merge',label:tr('安全合并','Safe merge')},
    {value:'local',label:tr('保留本机','Keep local')},
    {value:'incoming',label:tr(allowReplacement?'完整恢复':'采用导入值',allowReplacement?'Restore full backup':'Use incoming values')}
  ];
  const selection={defaultMode:'merge',modules:Object.create(null),rows:Object.create(null)};
  const expanded=new Set(),advancedExpanded=new Set(),visibleFields=new Map(),visibleModules=new Map(),perPage=24;
  let filter='all',page=0,dialog,disposed=false;
  const summary=recoveryNode61('p');
  const counts=recoveryNode61('p');
  const status=qcStatus('','neutral');
  const results=recoveryNode61('div');
  const heading=recoveryNode61('h2',tr('备份差异预览','Backup comparison'));
  const sourceLine=[source,createdAt&&new Date(createdAt).toLocaleString(language==='en'?'en':'zh-CN')].filter(Boolean).join(' · ');
  const sourceStatus=qcStatus(integrity||tr('格式、完整性与记录校验通过','Format, integrity and record checks passed'),integrity?'warning':'success');
  const filterField=qcField({
    label:tr('差异类型','Change type'),name:'recovery-filter',value:filter,
    options:[{value:'all',label:tr('全部业务差异','All business changes')},
      ...Object.entries(typeLabels).map(([value,label])=>({value,label})),
      {value:'technical',label:tr('技术与旧版数据','Technical and legacy data')}],
    onChange:value=>{filter=value;page=0;renderRows();}
  });
  const mode=qcChoice({
    label:tr('整体应用方式','Overall strategy'),value:selection.defaultMode,options:safeChoices,
    onChange:value=>{
      selection.defaultMode=value;
      selection.modules=Object.create(null);
      selection.rows=Object.create(null);
      syncSelections();
    }
  });
  const apply=qcButton({label:tr('检查所选并确认','Review and confirm'),variant:'primary',onClick:async()=>{
    const chosen=JSON.parse(JSON.stringify(selection));
    const impact=diff.impact(chosen);
    dialog?.destroy();
    dialog=qcDialog({
      title:impact.requiresConfirmation ? tr('确认覆盖或删除资料？','Confirm overwrites or removals?') : tr('确认导入所选资料？','Import selected data?'),
      message:recoveryImpactLabel61(impact)+' '+tr('提交前会校验所选结果，并创建本机保护快照。','The selection is checked and a local snapshot is created before writing.'),
      confirmLabel:tr('应用所选结果','Apply selection'),cancelLabel:tr('返回比较','Back to comparison'),danger:impact.requiresConfirmation,
      onConfirm:async()=>{
        await onApply(chosen,{confirmedDestructive:true});
        if(!disposed)setTimeout(()=>{if(!disposed)afterApply?.();},0);
      }
    });
    dialog.element.dataset.recoveryConfirm61='';
    dialog.open();
  }});
  const cancel=qcButton({label:tr('取消','Cancel'),onClick:onCancel});
  const controls=recoveryNode61('div',undefined,'recovery-controls61');
  controls.append(mode.element,filterField.element);
  const actions=recoveryNode61('div',undefined,'actions');
  actions.append(apply,cancel);
  host.replaceChildren(heading,recoveryNode61('p',sourceLine),sourceStatus,summary,controls,counts,results,status,actions);
  mode.refresh();

  function updateImpact(){
    const impact=diff.impact(selection);
    counts.textContent=tr('新增 '+impact.new+' · 内容冲突 '+impact.conflict+' · 本机独有 '+impact.local+' · 导入删除标记 '+impact.delete,
      'New '+impact.new+' · Conflicts '+impact.conflict+' · Local only '+impact.local+' · Incoming deletion markers '+impact.delete);
    summary.textContent=allowReplacement&&selection.defaultMode==='incoming'
      ? tr('完整恢复会移除未在导入备份中的本机业务资料。设备偏好和未识别的本机独有记录仍保留。',
        'Full restore removes local business data absent from the backup. Device preferences and local-only unrecognized records are retained.')
      : tr('安全合并会补充新增资料，冲突与删除标记默认保留本机。','Safe merge adds new data and retains local values for conflicts and deletion markers.');
    status.lastElementChild.textContent=recoveryImpactLabel61(impact);
    status.dataset.tone=impact.requiresConfirmation?'warning':'neutral';
    apply.disabled=!impact.selected&&!canApplyEmpty;
  }
  function syncSelections(){
    for(const [module,control] of visibleModules)control.value=selection.modules[module]||selection.defaultMode;
    for(const [row,control] of visibleFields)control.value=diff.choice(row,selection);
    updateImpact();
  }
  function buildRow(row){
    const detail=recoveryNode61('div');
    let filled=false;
    const names=row.fields.map(field=>field.name);
    const note=[typeLabels[row.type],...(names.length?names.slice(0,4):[technicalLabels[row.category]].filter(Boolean))].join(' · ');
    const item=qcDisclosure({title:row.title,note,content:detail});
    item.dataset.recoveryType61=row.type;
    item.dataset.recoveryCategory61=row.category;
    function fill(){
      if(filled)return;
      filled=true;
      const protectedRow=['device','revision','cache'].includes(row.category)||(row.type==='local'&&(!allowReplacement||row.category==='unknown'));
      if(protectedRow){
        detail.append(recoveryNode61('p',technicalLabels[row.category]||tr('此备份没有提供此项，不会删除。','This backup did not supply the item. It will be kept.')));
      }else{
        const select=qcField({label:tr('采用版本','Use version'),name:'recovery-row',value:diff.choice(row,selection),options:[
          {value:'local',label:tr('保留本机','Keep local')},
          {value:'incoming',label:row.type==='local'||row.type==='delete'?tr('确认删除','Select removal'):tr('使用导入版本','Use incoming version')}
        ],onChange:value=>{selection.rows[row.id]=value;updateImpact();}});
        select.control.dataset.recoveryRow61='';
        visibleFields.set(row,select.control);
        detail.append(select.element);
      }
      if(row.type==='delete')detail.append(qcStatus(tr('导入备份明确标记为删除','The backup explicitly marks this record as deleted'),'warning'));
      for(const field of row.fields){
        const pair=recoveryNode61('div',undefined,'recovery-pair61');
        pair.append(recoveryNode61('h4',field.name));
        for(const [label,a,b] of [[tr('本机','Local'),field.local,field.incoming],[tr('导入备份','Backup'),field.incoming,field.local]]){
          const side=recoveryNode61('div');
          side.append(recoveryNode61('strong',label),recoveryValueNode61(a,b,field.key,language));
          pair.append(side);
        }
        detail.append(pair);
      }
      const raw=recoveryNode61('details',undefined,'recovery-advanced61');
      raw.append(recoveryNode61('summary',tr('高级数据详情','Advanced data details')));
      function fillRaw(){
        if(raw.children.length>1)return;
        raw.append(recoveryNode61('p',row.path.join(' / ')),recoveryNode61('pre',tr('本机','Local')+'\n'+recoveryRaw61(row.local)),
          recoveryNode61('pre',tr('导入备份','Backup')+'\n'+recoveryRaw61(row.incoming)));
      }
      raw.open=advancedExpanded.has(row.id);
      if(raw.open)fillRaw();
      raw.addEventListener('toggle',()=>{
        if(raw.open){advancedExpanded.add(row.id);fillRaw();}
        else advancedExpanded.delete(row.id);
      });
      detail.append(raw);
    }
    item.open=expanded.has(row.id);
    if(item.open)fill();
    item.addEventListener('toggle',()=>{
      if(item.open){expanded.add(row.id);fill();}
      else expanded.delete(row.id);
    });
    return item;
  }
  function renderRows(){
    visibleFields.clear();visibleModules.clear();
    const matching=rows.filter(row=>filter==='technical'?row.category!=='business':row.category==='business'&&(filter==='all'||row.type===filter));
    const groups=new Map();
    for(const row of matching) {
      if(!groups.has(row.module))groups.set(row.module,[]);
      groups.get(row.module).push(row);
    }
    const grouped=[...groups.values()];
    let remaining=page*perPage,size=perPage;
    const shown=[];
    for(const group of grouped){
      if(remaining>=group.length){remaining-=group.length;continue;}
      if(!size)break;
      const slice=group.slice(remaining,remaining+size);
      remaining=0;
      size-=slice.length;
      const first=slice[0],actions=[];
      if(first.category==='business'){
        const field=qcField({label:tr('此模块','This module'),name:'recovery-module',value:selection.modules[first.module]||selection.defaultMode,
          options:safeChoices.map(item=>item.value==='incoming'?{...item,label:tr('使用导入模块','Use incoming module')}:item),
          onChange:value=>{
            selection.modules[first.module]=value;
            for(const row of rows)if(row.module===first.module)delete selection.rows[row.id];
            syncSelections();
          }});
        field.control.dataset.recoveryModule61=first.module;
        visibleModules.set(first.module,field.control);
        actions.push(field.element);
      }
      shown.push(qcGroup({title:first.moduleLabel,actions,rows:slice.map(buildRow)}));
    }
    if(!shown.length)shown.push(recoveryNode61('p',tr('没有符合条件的差异。','No matching changes.')));
    if(matching.length>perPage){
      const pages=recoveryNode61('div',undefined,'actions');
      pages.append(qcButton({label:tr('上一页','Previous page'),disabled:page===0,onClick:()=>{page--;renderRows();}}),
        recoveryNode61('span',(page+1)+' / '+Math.ceil(matching.length/perPage)),
        qcButton({label:tr('下一页','Next page'),disabled:(page+1)*perPage>=matching.length,onClick:()=>{page++;renderRows();}}));
      shown.push(pages);
    }
    results.replaceChildren(...shown);
    updateImpact();
  }
  renderRows();
  const observer=new MutationObserver(()=>{if(!host.isConnected)destroy();});
  observer.observe(document.body,{childList:true,subtree:true});
  function destroy(){
    if(disposed)return;
    disposed=true;
    observer.disconnect();
    mode.destroy();
    dialog?.destroy();
    host.replaceChildren();
  }
  return {destroy};
}
export {showRecoveryPreview61};
