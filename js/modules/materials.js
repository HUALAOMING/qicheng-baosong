import {showQichengDialog} from '../utils/browser-dialog.js';
import {folderName54, createFolder54, renameFolder54, moveFiles54, removeFolder54, renameFile54, filterFiles54} from '../file-model54.js';
import {generateFilesArchive54} from '../modular-backup54.js';
import { storage } from '../storage.js';
import { tasks } from '../tasks.js';
import { ctx } from '../state.js';
import { $, $$, checkbox, download, esc, formatSize3, heading3, icon3, readFile, safeFilename3, toast, tr, uid, moveIn } from '../utils/helpers.js';
import { cleanCrop, normalizeAssets3 } from '../model.js';
import { save, scheduleSave } from '../autosave.js';
import { confirmAction, render, changed, go3 } from '../app.js';
import {routeHref61,unfiledRouteId61} from '../navigation61.js';
import {qcButton,qcCheckbox,qcEmpty,qcGroup,qcMenu,qcRow} from '../ui-components.js';
import { openCropDialog, photoArray } from './images.js';
import { MODULE_NAMES } from '../constants.js';
// 启程 · js/modules/materials.js


function ownerObject3 (owner) {
  if (owner === 'avatar') return null;
  if (['awardDraft', 'experienceDraft', 'practiceDraft', 'achievementDraft', 'bookDraft'].includes (owner)) return ctx.state [owner];
  if (owner === 'media') return {
    photos : ctx.state.media
  };
  const parts = owner.replace (/^block-/, 'custom:').replace (/^block:/, 'custom:').split (':'), kind = parts [0], id = parts.slice (1).join (':');
  return (kind === 'learning' ? ctx.state.learning.books : kind === 'custom' ? ctx.state.customBlocks : ctx.state [kind] ||
  []).find (x => x.id === id)
}

function assetBy3 (id) {
  return ctx.state.assets.find (a => a.id === id)
}
async function downloadAsset521(asset){
  try{download(await storage.assetBlob(asset),asset.mime,asset.name);}catch(error){toast('无法读取原始附件：'+error.message);}
}

function attachmentPanel3 (owner) {
  const x = ownerObject3 (owner);
  if (! x) return '';
  const photos = x.photos || [], files = (x.attachments || []).map (assetBy3).filter (Boolean);
  return '<div class="attachment-panel"><div class="panel-title"><h3>' + tr ('图片与文件附件', 'Photos & attachments') + '</h3><span class="badge">' +
  (photos.length + files.length) + '</span></div><div class="actions"><label class="file-button">' + icon3 ('folder') +
  tr ('从本地上传', 'Upload from device') + '<input type="file" data-import3="' + esc (owner) + '" multiple hidden></label><button type="button" data-picker3="' +
  esc (owner) + '">' + tr ('从资料中心选择', 'Choose from Materials') + '</button></div>' + (photos.length ? '<div class="attachment-photos">' +
  photos.map ((p, i) => '<article><img data-original-asset521="' + esc(p.assetId||'') + '" src="' + esc (p.data) + '" alt="' + esc (p.name) + '"><input data-caption3="' +
  esc (owner) + '" data-index="' + i + '" value="' + esc (p.caption || '') + '" placeholder="' + tr ('照片说明', 'Caption') +
  '"><div class="actions"><button type="button" data-crop-photo="' + esc (owner) + ':' + i + '">' + tr ('裁剪', 'Crop') +
  '</button><button type="button" data-photo-move3="' + esc (owner) + '" data-index="' + i + '" data-dir="-1" aria-label="' +
  tr ('照片上移', 'Move photo up') + '" ' + (! i ? 'disabled' : '') + '>↑</button><button type="button" data-photo-move3="' +
  esc (owner) + '" data-index="' + i + '" data-dir="1" aria-label="' + tr ('照片下移', 'Move photo down') + '" ' + (i === photos.length - 1 ?
  'disabled' : '') + '>↓</button><button type="button" data-unlink-photo3="' + esc (owner) + '" data-index="' + i +
  '">' + tr ('移除关联', 'Unlink') + '</button></div></article>').join ('') + '</div>' : '') + (files.length ? '<div class="attachment-files">' +
  files.map (a => '<div><span>' + icon3 ('folder') + esc (a.name) + ' <small>' + formatSize3 (a.size) + '</small></span><div><button type="button" data-download-asset3="' +
  a.id + '">' + tr ('下载', 'Download') + '</button><button type="button" data-unlink-file3="' + esc (owner) + '" data-id="' +
  a.id + '">' + tr ('移除关联', 'Unlink') + '</button></div></div>').join ('') + '</div>' : '') + '</div>'
}

async function addAsset3 (file, kind) {
  if (file.size > 50 * 1048576) throw Error (tr ('单个文件应小于50MB', 'Each file must be under 50 MB'));
  if (ctx.state.assets.length >= 1500) throw Error (tr ('最多支持1500项资料', 'Up to 1500 materials'));
  const data = await readFile (file);
  // Decode only when the user opens or crops an image. Upload preserves exact bytes.
  let a = ctx.state.assets.find (a => a.kind !== 'export' && a.data === data);
  if (! a) {
    a = {
      id : uid (), name : file.name, mime : file.type || 'application/octet-stream', kind : kind || (/^image\/(jpeg|png|webp|gif)$/.test (file.type) ?
      'image' : 'file'), data, size : file.size, createdAt : new Date ().toISOString (), source : 'upload'
    };
    ctx.state.assets.push (a)
  }
  return a
}

function linkAsset3 (asset, owner) {
  if (owner === 'center') return null;
  if (owner === 'avatar') {
    if (asset.kind !== 'image') return null;
    ctx.state.avatar = {
      id : uid (), assetId : asset.id, name : asset.name, data : asset.data, caption : '', crop : cleanCrop ()
    };
    ctx.state.avatarCrop = {
      x : 50, y : 50, zoom : 1
    };
    return {
      owner : 'avatar', index : 0
    }
  }
  const x = ownerObject3 (owner);
  if (! x) return null;
  if (asset.kind === 'image') {
    x.photos ||= [];
    if (x.photos.some (p => p.assetId === asset.id)) return null;
    x.photos.push ( {
      id : uid (), assetId : asset.id, name : asset.name, data : asset.data, caption : '', crop : cleanCrop ()
    });
    return {
      owner, index : x.photos.length - 1
    }
  }
  x.attachments ||= [];
  if (! x.attachments.includes (asset.id)) x.attachments.push (asset.id);
  return null
}

async function importAssets3 (files, owner = 'center') {
  if (ctx.busy || ctx.uploadBusy) return;
  const list = [...files];
  if (! list.length) return;
  if (list.length > 50) return toast (tr ('一次最多选择50个文件', 'Select up to 50 files at a time'));
  ctx.uploadBusy = true;
  ctx.busy = true;
  const task521=tasks.start('批量图片与附件处理');
  let processed521=0;
  const queue = [], errors = [], originalIDs54 = new Set(ctx.state.assets.map(a=>a.id)), targetFolder54 = ['center','resume-center'].includes(owner) && /^(?:images|files|my-resumes):folder\//.test(ctx.state.route) ? activeMaterialFolder54 : '';
  try {
    for (const f of owner === 'avatar' ? list.slice (0, 1) : list) {
      task521.stage('读取并校验文件',{done:processed521,total:owner==='avatar'?1:list.length});
      try {
        if (owner === 'avatar' && ! /^image\/(jpeg|png|webp|gif)$/.test (f.type)) throw Error (tr ('请选择 JPG、PNG、WebP 或 GIF 照片',
        'Choose JPG, PNG, WebP or GIF'));
        const a = await addAsset3 (f);
        if(!originalIDs54.has(a.id))a.folderId=targetFolder54;
        if(owner==='resume-center')a.collection='resume';
        const ref = linkAsset3 (a, owner==='resume-center'?'center':owner);
        if (ref) queue.push (ref)
      }
      catch (e) {
        errors.push (f.name + ': ' + e.message)
      }
      processed521++;
      task521.stage('已校验文件',{done:processed521,total:owner==='avatar'?1:list.length});
    }
    normalizeAssets3 ();
    task521.stage('写入附件与关联记录，等待数据库提交');
    if(!await save())throw new Error('附件尚未成功提交，请保留当前页面并重试或备份。');
    render ();
    if(errors.length)task521.fail(new Error('部分文件未能导入：'+errors.join('; ')));else task521.succeed('已提交 '+(owner==='avatar'?1:list.length)+' 个文件');
    toast (tr ('资料已添加', 'Materials added') + (errors.length ? ' · ' + errors.join ('; ') : ''))
  }
  catch(error){task521.fail(error);toast(error.message);return;}
  finally {
    ctx.busy = false;
    ctx.uploadBusy = false
  }
  if (queue.length) {
    const first = queue.shift ();
    openCropDialog (first.owner, first.index, queue)
  }
}

function assetUsage3 (id) {
  const result = [];
  for (const [kind, arr] of [['awards', ctx.state.awards], ['experiences', ctx.state.experiences], ['practices', ctx.state.practices],
  ['achievements', ctx.state.achievements], ['custom', ctx.state.customBlocks], ['learning', ctx.state.learning.books]]) for (const x of arr) if (x.photos?.some (p =>
  p.assetId === id) || x.attachments?.includes (id)) result.push ( {
    owner : kind + ':' + x.id, label : x.title || kind
  });
  if (ctx.state.avatar?.assetId === id) result.push ( {
    owner : 'avatar', label : tr ('个人照片', 'Portrait')
  });
  return result
}

let activeMaterialFolder54 = '';
const materialSelection54 = new Set(), archiveSelection54 = new Set();
function folderOptions54(selected = '') {
  return '<option value="" '+(!selected?'selected':'')+'>未分类</option>'+(ctx.state.assetFolders||[]).map(folder=>'<option value="'+esc(folder.id)+'" '+(selected===folder.id?'selected':'')+'>'+esc(folder.name)+'</option>').join('');
}
let materialMenu61=null;
let bulkMaterials61=false;
function materialLocation61(route) {
  const [base,extra='']=route.split(':');
  const [view,part='']=extra.split('/');
  return {base,view,id:decodeURIComponent(part)};
}
function materialFolderRoute61(base,id) {
  return base+':folder/'+encodeURIComponent(id||unfiledRouteId61);
}
function materialsPage3(kind) {
  normalizeAssets3();
  for(const id of materialSelection54)if(!ctx.state.assets.some(asset=>asset.id===id))materialSelection54.delete(id);
  const {view,id}=materialLocation61(ctx.state.route);
  const asset=view==='item'&&assetBy3(id);
  activeMaterialFolder54=view==='folder'&&ctx.state.assetFolders.some(folder=>folder.id===id)?id:asset?.folderId||'';
  const title=asset?.name||(view==='folder'&&id===unfiledRouteId61?tr('未分类','Unfiled'):view==='folder'&&activeMaterialFolder54?folderName54(ctx.state,activeMaterialFolder54):
    kind==='resume'?tr('上传的简历','Uploaded resumes'):kind==='image'?tr('图片管理','Images'):tr('文件管理','Files'));
  return '<section class="material-browser61 qc-scope" data-material-browser61="'+kind+'"><header class="explore-heading"><h1>'+esc(title)+'</h1></header><div data-material-tools61></div><div data-material-list61></div></section>';
}
function materialMenuItems61(asset) {
  return [
    {label:tr('重命名','Rename'),icon:'edit',onSelect:()=>showRenameAsset54(asset.id)},
    {label:tr('移动','Move'),icon:'folder',onSelect:()=>showMoveAssets54([asset.id])},
    {label:tr('关联到记录','Attach to record'),icon:'link',onSelect:()=>showAttach3(asset.id)},
    {label:tr('删除','Delete'),icon:'close',danger:true,onSelect:async()=>{await deleteAsset3(asset.id);if(!assetBy3(asset.id))void go3(materialFolderRoute61(materialLocation61(ctx.state.route).base,asset.folderId));}}
  ];
}
function materialBrowser61() {
  materialMenu61?.destroy();materialMenu61=null;
  const host=$('[data-material-browser61]');
  if(!host) return;
  const {base,view,id}=materialLocation61(ctx.state.route);
  const kind=host.dataset.materialBrowser61;
  const list=host.querySelector('[data-material-list61]');
  const tools=host.querySelector('[data-material-tools61]');
  if(!list||!tools)return;
  tools.className='material-tools61';
  function addMenu(items) {
    materialMenu61=qcMenu({label:tr('更多操作','More actions'),items});
    tools.append(materialMenu61.element);
  }
  const missing=()=>{
    list.append(qcEmpty({title:tr('找不到这项资料','Material not found'),message:tr('记录可能已移动或删除。','It may have been moved or deleted.'),action:qcButton({label:tr('返回资料列表','Back to files'),onClick:()=>go3(base)})}));
  };
  if(view==='item') {
    const asset=assetBy3(id);
    if(!asset||!filterFiles54({assets:[asset]},{kind}).length){missing();return;}
    tools.append(qcButton({label:tr('打开原件','Open original'),variant:'primary',icon:'file',onClick:()=>openAsset521(asset.id)}),
      qcButton({label:tr('下载','Download'),icon:'download',onClick:()=>downloadAsset521(asset)}));
    addMenu(materialMenuItems61(asset));
    const details=document.createElement('dl');details.className='material-metadata61';
    const uses=assetUsage3(asset.id).map(use=>use.label);
    for(const [label,value] of [
      [tr('文件类型','File type'),asset.name.includes('.')?asset.name.split('.').pop().toUpperCase():asset.mime||tr('文件','File')],
      [tr('大小','Size'),formatSize3(asset.size)],
      [tr('文件夹','Folder'),activeMaterialFolder54?folderName54(ctx.state,activeMaterialFolder54):tr('未分类','Unfiled')],
      [tr('关联记录','Linked records'),uses.join('、')||tr('无','None')]
    ]) {
      const dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=label;dd.textContent=value;details.append(dt,dd);
    }
    list.append(details);return;
  }
  if(view==='folder'&&id!==unfiledRouteId61&&!activeMaterialFolder54){missing();return;}
  const search=document.createElement('input');search.type='search';search.id='assetSearch3';search.className='qc-input';
  search.value=ctx.assetSearch3;search.placeholder=tr('按文件名搜索','Search filenames');
  search.setAttribute('aria-label',search.placeholder);
  const label=document.createElement('label');label.className='search3';label.append(search);tools.append(label);
  const upload=document.createElement('input');upload.type='file';upload.hidden=true;upload.multiple=true;
  upload.dataset.import3=kind==='resume'?'resume-center':'center';
  if(kind==='image') upload.accept='image/jpeg,image/png,image/webp,image/gif';
  const uploadButton=qcButton({label:tr('上传文件','Upload files'),variant:'primary',icon:'upload',onClick:()=>upload.click()});
  const folderButton=qcButton({label:tr('新建文件夹','New folder'),icon:'plus',onClick:()=>showFolderDialog54()});folderButton.dataset.createFolder54='';
  tools.append(upload,uploadButton,folderButton,qcButton({
    label:bulkMaterials61?tr('完成批量选择','Done selecting'):tr('批量选择','Select multiple'),
    variant:'quiet',onClick:()=>{bulkMaterials61=!bulkMaterials61;if(!bulkMaterials61)materialSelection54.clear();render();}
  }));
  if(activeMaterialFolder54) addMenu([
    {label:tr('重命名文件夹','Rename folder'),icon:'edit',onSelect:()=>showFolderDialog54(activeMaterialFolder54)},
    {label:tr('删除文件夹','Delete folder'),icon:'close',danger:true,onSelect:async()=>{
      const folder=activeMaterialFolder54;
      if(!await confirmAction(tr('删除这个文件夹？','Delete this folder?'),tr('文件及引用会保留，文件将移到未分类。','Files and references are kept. Files move to Unfiled.'),tr('删除文件夹','Delete folder')))return;
      removeFolder54(ctx.state,folder);changed(false);void go3(base);
    }}
  ]);
  const makeLink=(target,options)=>qcRow({...options,href:routeHref61(target),onNavigate:()=>go3(target)});
  const visibleFiles=()=>filterFiles54(ctx.state,{kind,folder:view==='folder'?activeMaterialFolder54:search.value.trim()?'*':'',search:search.value});
  function draw() {
    list.replaceChildren();
    if(!view&&!search.value.trim()){
      const folders=ctx.state.assetFolders.map(folder=>{
        const row=makeLink(materialFolderRoute61(base,folder.id),{title:folder.name,icon:'folder',note:filterFiles54(ctx.state,{kind,folder:folder.id}).length+tr(' 项',' items')});
        row.dataset.folder54=folder.id;
        return row;
      });
      if(folders.length)list.append(qcGroup({title:tr('文件夹','Folders'),rows:folders}));
    }
    const fileRows=visibleFiles().map(asset=>{
      const link=makeLink(base+':item/'+encodeURIComponent(asset.id),{title:asset.name,icon:kind==='image'?'palette':'file',
        note:[asset.name.includes('.')?asset.name.split('.').pop().toUpperCase():null,formatSize3(asset.size),search.value.trim()&&!view?(asset.folderId?folderName54(ctx.state,asset.folderId):tr('未分类','Unfiled')):null].filter(Boolean).join(' · ')});
      link.dataset.materialAsset61=asset.id;
      if(!bulkMaterials61)return link;
      const row=document.createElement('div');row.className='material-row61';
      const selection=qcCheckbox({label:'',value:materialSelection54.has(asset.id),onChange:checked=>{
        checked?materialSelection54.add(asset.id):materialSelection54.delete(asset.id);updateSelected();
      }});
      selection.input.dataset.materialCheck54=asset.id;selection.input.setAttribute('aria-label',tr('选择 ','Select ')+asset.name);
      row.append(selection.element,link);return row;
    });
    if(fileRows.length)list.append(qcGroup({title:!view&&!search.value.trim()?tr('未分类文件','Unfiled files'):tr('文件','Files'),rows:fileRows}));
    else list.append(qcEmpty({title:tr('没有匹配的文件','No matching files'),message:tr('可上传文件或修改筛选条件。','Upload files or change the search.')}));
  }
  const selectionBar=document.createElement('div');selectionBar.className='material-tools61';selectionBar.hidden=!bulkMaterials61;
  const selected=document.createElement('span');selected.id='materialSelected54';selected.setAttribute('role','status');
  const move=qcButton({label:tr('移动所选','Move selected'),onClick:()=>showMoveAssets54([...materialSelection54])});
  const archive=qcButton({label:tr('导出所选 ZIP','Export selected ZIP'),onClick:()=>downloadSelection54([...materialSelection54])});
  function updateSelected() {
    selected.textContent=materialSelection54.size+tr(' 项已选',' selected');
    move.disabled=archive.disabled=!materialSelection54.size;
  }
  selectionBar.append(selected,qcButton({label:tr('选择当前列表','Select visible'),onClick:()=>{
    visibleFiles().forEach(asset=>materialSelection54.add(asset.id));draw();updateSelected();
  }}),move,archive);
  host.insertBefore(selectionBar,list);
  search.addEventListener('input',()=>{ctx.assetSearch3=search.value;draw();});
  updateSelected();
  draw();
}

function materialDialog54(title, body, apply) {
  let dialog=$('#materialDialog54');if(!dialog){dialog=document.createElement('dialog');dialog.id='materialDialog54';dialog.className='material-dialog54';document.body.append(dialog);}
  dialog.innerHTML='<form><h2>'+esc(title)+'</h2>'+body+'<p id="materialError54" class="hint" role="alert"></p><div class="actions"><button type="button" data-material-cancel54>'+tr('取消','Cancel')+'</button><button type="submit" class="primary">'+tr('确认','Confirm')+'</button></div></form>';
  dialog.querySelector('[data-material-cancel54]').onclick=()=>dialog.close();
  dialog.querySelector('form').onsubmit=event=>{event.preventDefault();try{apply();dialog.close();changed();}catch(error){$('#materialError54').textContent=error.message;}};
  showQichengDialog(dialog);dialog.querySelector('input,select')?.focus();
}
function showFolderDialog54(id) {
  const folder=(ctx.state.assetFolders||[]).find(folder=>folder.id===id);
  materialDialog54(tr(folder?'重命名文件夹':'新建文件夹',folder?'Rename folder':'New folder'),'<label class="field"><span>'+tr('文件夹名称','Folder name')+'</span><input id="materialName54" maxlength="100" required value="'+esc(folder?.name||'')+'"></label>',()=>{
    const value=$('#materialName54').value;
    if(folder)renameFolder54(ctx.state,id,value);
    else {
      const created=createFolder54(ctx.state,value,uid());
      void go3(materialFolderRoute61(materialLocation61(ctx.state.route).base,created.id));
    }
  });
}
function showRenameAsset54(id) {
  const asset=assetBy3(id);if(!asset)return;
  materialDialog54(tr('重命名文件','Rename file'),'<label class="field"><span>'+tr('文件名','Filename')+'</span><input id="materialName54" maxlength="240" required value="'+esc(asset.name)+'"></label><p class="hint">'+tr('省略扩展名时会保留原扩展名；文件内容和关联不变。','The original extension is kept if omitted; file bytes and links are preserved.')+'</p>',()=>renameFile54(ctx.state,id,$('#materialName54').value));
}
function showMoveAssets54(ids) {
  if(!ids.length)return toast(tr('请先选择文件。','Select some files first.'));
  materialDialog54(tr('移动文件到文件夹','Move files to folder'),'<p>'+tr('所选文件：','Selected files: ')+ids.length+'</p><label class="field"><span>'+tr('目标文件夹','Destination folder')+'</span><select id="materialFolderDestination54">'+folderOptions54(assetBy3(ids[0])?.folderId)+'</select></label>',()=>moveFiles54(ctx.state,ids,$('#materialFolderDestination54').value));
}

function outputsPage3 () {
  return heading3 ('MATERIALS / OUTPUTS', tr ('每一次导出，留存于此。', 'Every exported document, kept here.'), tr ('保存生成的简历、阅读档案和其他文档，可再次下载或删除。',
  'Download your generated resumes, reading dossiers and other documents again.')) + '<section class="panel"><div class="outputs-list3">' +
  (ctx.state.exportHistory.length ? [...ctx.state.exportHistory].reverse ().map (x => {
    const a = assetBy3 (x.assetId); return a ? '<article><div class="output-icon">' + icon3 ('export') + '</div><div><h3>' +
    esc (a.name) + '</h3><p>' + tr (x.purpose === 'reading' ? '阅读资料' : x.purpose === 'custom' ? '自定义文档' : '申请简历', x.purpose === 'reading' ?
    'Reading dossier' : x.purpose === 'custom' ? 'Custom document' : 'Application resume') + ' · ' + x.type.toUpperCase () +
    ' · ' + formatSize3 (a.size) + ' · ' + new Date (x.createdAt).toLocaleString () + '</p></div><div class="actions"><button data-download-asset3="' +
    a.id + '">' + tr ('下载', 'Download') + '</button><button data-delete-asset3="' + a.id + '">' + tr ('删除', 'Delete') +
    '</button></div></article>' : ''
  }).join ('') : '<div class="empty3">' + icon3 ('export') + '<p>' + tr ('导出的文件会自动保存在这里。', 'Exported files are automatically kept here.') +
  '</p><button data-go3="studio" class="primary">' + tr ('开始编排', 'Create a document') + '</button></div>') + '</div></section>'
}

function showPicker3 (owner) {
  ctx.assetPickerTarget3 = owner;
  let d = $ ('#assetPicker3');
  if (! d) {
    d = document.createElement ('dialog');
    d.id = 'assetPicker3';
    d.className = 'asset-picker3';
    document.body.append (d)
  }
  const list = ctx.state.assets.filter (a => (! ['avatar', 'media'].includes (owner) || a.kind === 'image'));
  d.innerHTML = '<div class="dialog-head3"><h2>' + tr ('从资料中心选择', 'Choose from Materials') + '</h2><button data-close-dialog3="assetPicker3">×</button></div><p class="hint">' +
  tr ('选择已有图片或文件；保留原文件，并添加到当前记录。', 'Select existing files or photos to attach to this record.') + '</p><div class="picker-grid3">' +
  (list.length ? list.map (a => '<label>' + checkbox (false, 'data-picker-asset3="' + a.id + '"', a.kind === 'image' ?
  '<span class="file-mark3">'+icon3('folder')+'</span>' : '<span class="file-mark3">' + icon3 ('folder') + '</span>') + '<strong>' +
  esc (a.name) + '</strong><small>' + formatSize3 (a.size) + '</small></label>').join ('') : '<div class="empty">' +
  tr ('资料中心暂无可选文件。请先上传。', 'Upload some materials first.') + '</div>') + '</div><div class="dialog-actions3"><button data-close-dialog3="assetPicker3">' +
  tr ('取消', 'Cancel') + '</button><button class="primary" id="applyAssetPicker3">' + tr ('添加所选', 'Attach selected') +
  '</button></div>';
  showQichengDialog(d);
  $$ ('[data-close-dialog3]').forEach (b => b.onclick = () => d.close ());
  $ ('#applyAssetPicker3').onclick = async () => {
    const queue = [];
    for (const e of $$ ('[data-picker-asset3]:checked')) {
      const ref = linkAsset3 (assetBy3 (e.dataset.pickerAsset3), owner);
      if (ref) queue.push (ref)
    }
    d.close ();
    await save ();
    render ();
    if (queue.length) {
      const first = queue.shift ();
      openCropDialog (first.owner, first.index, queue)
    }
  }
}

async function deleteAsset3 (id) {
  const a = assetBy3 (id);
  if (! a) return;
  const references53=(value)=>{if(!value||typeof value!=='object')return false;if(value.assetId===id)return true;if(Array.isArray(value.attachments)&&value.attachments.includes(id))return true;return Object.values(value).some(child=>typeof child==='object'&&references53(child));};
  if(ctx.state.versions.some(v=>references53(v.resume53))){toast('此原始附件仍被简历版本引用，请先在相应版本中移除关联，再删除文件。');return;}
  const use = assetUsage3 (id);
  if (! await confirmAction (tr ('删除这份资料？', 'Delete this material?'), a.name + tr ('。将删除原始资料，并解除所有记录中的关联。当前关联数量：', '. This removes the source and all links. Linked records: ') +
  use.length, tr ('确认删除', 'Delete'))) return;
  ctx.state.assets = ctx.state.assets.filter (a => a.id !== id);
  ctx.state.exportHistory = ctx.state.exportHistory.filter (x => x.assetId !== id);
  if (ctx.state.avatar?.assetId === id) ctx.state.avatar = null;
  ctx.state.media = ctx.state.media.filter (p => p.assetId !== id);
  for (const o of [ctx.state.awardDraft, ctx.state.experienceDraft, ctx.state.practiceDraft, ctx.state.achievementDraft,
  ctx.state.bookDraft, ...ctx.state.awards, ...ctx.state.experiences, ...ctx.state.practices, ...ctx.state.achievements,
  ...ctx.state.customBlocks, ...ctx.state.learning.books]) {
    o.photos = (o.photos || []).filter (p => p.assetId !== id);
    o.attachments = (o.attachments || []).filter (x => x !== id)
  }
  await save ();
  render ()
}

function archivePage3 () {
  normalizeAssets3();
  for(const id of archiveSelection54)if(!assetBy3(id))archiveSelection54.delete(id);
  const folders=[['',tr('未分类','Unfiled')],...(ctx.state.assetFolders||[]).map(folder=>[folder.id,folder.name])];
  return heading3('MATERIALS / ZIP',tr('选择需要带走的资料。','Choose the files to take with you.'),tr('按文件夹或单个文件选择；首次进入不默认勾选。ZIP 保存文件原件与分类，可在设置的“导入与导出”页面恢复。','Select folders or individual files. Nothing is selected by default. Restore the ZIP from Import & export in Settings.'))+'<section class="panel archive-selection54"><div class="panel-title"><h2>'+tr('个人资料 ZIP','Personal files ZIP')+'</h2><span class="badge" id="archiveCount54" aria-live="polite"></span></div><div class="actions"><button data-archive-all54>'+tr('全部选择','Select all')+'</button><button data-archive-clear54>'+tr('取消全部','Clear all')+'</button></div><div class="archive-folders54">'+folders.map(([id,name])=>{const files=ctx.state.assets.filter(a=>(a.folderId||'')===id);if(!files.length)return '';return '<details open><summary><label><input type="checkbox" data-archive-folder54="'+esc(id)+'" aria-label="选择文件夹 '+esc(name)+'"><strong>'+esc(name)+'</strong> <small>'+files.length+' '+tr('项','items')+'</small></label></summary><div class="archive-files54">'+files.map(a=>'<label><input type="checkbox" data-archive-file54="'+esc(a.id)+'" '+(archiveSelection54.has(a.id)?'checked':'')+'><span>'+esc(a.name)+'</span><small>'+formatSize3(a.size)+'</small></label>').join('')+'</div></details>';}).join('')+(ctx.state.assets.length?'':'<p class="hint">'+tr('暂无可导出的文件。','No files to export.')+'</p>')+'</div><label class="field"><span>'+tr('压缩包名称','ZIP filename')+'</span><input id="packageName3" value="'+esc(ctx.state.filePackageName)+'"></label><p class="hint">'+tr('此压缩包不包含文字进度或学习数据；请在设置中按需分别备份。','This archive contains files only. Back up progress and learning separately in Settings.')+'</p><button class="primary" data-action3="archive">'+icon3('export')+tr('导出所选资料','Export selected files')+'</button></section>';
}
async function downloadSelection54(ids) {
  if(!ids.length)return toast(tr('请先选择要导出的文件或文件夹。','Select files or folders to export.'));
  if(ctx.busy||ctx.uploadBusy)return;
  ctx.busy=true;
  try{
    toast(tr('正在打包所选资料…','Preparing selected files…'));
    const blob=await generateFilesArchive54(ids);
    download(blob,'application/zip',safeFilename3(ctx.state.filePackageName||'我的个人资料')+'.zip');
    toast(tr('所选资料已打包，共 ','Archive ready: ')+ids.length+tr(' 项。',' files.'));
  }catch(error){toast(tr('打包失败：','Archive failed: ')+error.message);}
  finally{ctx.busy=false;}
}
async function exportArchive3 () {
  return downloadSelection54([...archiveSelection54]);
}
function updateArchiveSelection54() {
  for(const input of $$('[data-archive-file54]'))input.checked=archiveSelection54.has(input.dataset.archiveFile54);
  for(const input of $$('[data-archive-folder54]')){
    const files=ctx.state.assets.filter(a=>(a.folderId||'')===input.dataset.archiveFolder54),count=files.filter(a=>archiveSelection54.has(a.id)).length;
    input.checked=!!files.length&&count===files.length;input.indeterminate=count>0&&count<files.length;
  }
  const assets=ctx.state.assets.filter(a=>archiveSelection54.has(a.id));
  if($('#archiveCount54'))$('#archiveCount54').textContent=tr('已选 ','Selected ')+assets.length+' '+tr('项','files')+' · '+formatSize3(assets.reduce((total,a)=>total+a.size,0));
  const button=$('[data-action3="archive"]');if(button)button.disabled=!assets.length;
}

function bindAssetCards3 () {
  $$('[data-open-asset521]').forEach(b=>b.onclick=()=>openAsset521(b.dataset.openAsset521));
  $$ ('.asset-grid3 [data-download-asset3]').forEach (b => b.onclick = () => {
    const a = assetBy3 (b.dataset.downloadAsset3); downloadAsset521(a)
  });
  $$ ('.asset-grid3 [data-delete-asset3]').forEach (b => b.onclick = () => deleteAsset3 (b.dataset.deleteAsset3));
  $$ ('.asset-grid3 [data-attach-asset3]').forEach (b => b.onclick = () => showAttach3 (b.dataset.attachAsset3));
  $$('[data-rename-asset54]').forEach(b=>b.onclick=()=>showRenameAsset54(b.dataset.renameAsset54));
  $$('[data-move-asset54]').forEach(b=>b.onclick=()=>showMoveAssets54([b.dataset.moveAsset54]));
}

function showAttach3 (id) {
  const a = assetBy3 (id);
  if (! a) return;
  let d = $ ('#attachDestination3');
  if (! d) {
    d = document.createElement ('dialog');
    d.id = 'attachDestination3';
    document.body.append (d)
  }
  const destinations = [...(a.kind === 'image' ? [['avatar', tr ('基本信息：个人照片', 'Profile portrait')]] : []), ...['awards',
  'experiences', 'practices', 'achievements'].flatMap (k => ctx.state [k].map (x => [k + ':' + x.id, tr (...MODULE_NAMES [k]) +
  ' · ' + x.title])), ...ctx.state.customBlocks.map (x => ['custom:' + x.id, tr ('自定义：', 'Custom: ') + (x.title || tr ('未命名',
  'Untitled'))]), ...ctx.state.learning.books.map (x => ['learning:' + x.id, tr ('阅读：', 'Reading: ') + x.title])];
  d.innerHTML = '<form method="dialog"><h2>' + tr ('关联到记录', 'Attach to a record') + '</h2><p>' + esc (a.name) + '</p><label class="field"><span>' +
  tr ('选择已有记录', 'Select a saved record') + '</span><select id="attachmentDestination3">' + destinations.map (([id, label]) =>
  '<option value="' + id + '">' + esc (label) + '</option>').join ('') + '</select></label>' + (destinations.length ?
  '' : '<p>' + tr ('请先录入一条记录。', 'Save a record first.') + '</p>') + '<div class="actions"><button>' + tr ('取消', 'Cancel') +
  '</button><button type="button" class="primary" id="applyAttachment3" ' + (! destinations.length ? 'disabled' : '') +
  '>' + tr ('确认关联', 'Attach') + '</button></div></form>';
  showQichengDialog(d);
  $ ('#applyAttachment3').onclick = async () => {
    const owner = $ ('#attachmentDestination3').value, ref = linkAsset3 (a, owner);
    d.close ();
    await save ();
    render ();
    if (ref) openCropDialog (ref.owner, ref.index)
  }
}

export { ownerObject3, assetBy3, attachmentPanel3, addAsset3, linkAsset3, importAssets3, assetUsage3, materialsPage3, outputsPage3, showPicker3, deleteAsset3, archivePage3, exportArchive3, bindAssetCards3, showAttach3 };

// All controls for this feature, in their original override order.
function bindMaterialsControls () {
  materialBrowser61();
  bindAssetCards3();
  $$('[data-archive-file54]').forEach(input=>input.onchange=()=>{input.checked?archiveSelection54.add(input.dataset.archiveFile54):archiveSelection54.delete(input.dataset.archiveFile54);updateArchiveSelection54();});
  $$('[data-archive-folder54]').forEach(input=>input.onchange=()=>{for(const asset of ctx.state.assets.filter(a=>(a.folderId||'')===input.dataset.archiveFolder54))input.checked?archiveSelection54.add(asset.id):archiveSelection54.delete(asset.id);updateArchiveSelection54();});
  if($('[data-archive-all54]'))$('[data-archive-all54]').onclick=()=>{ctx.state.assets.forEach(asset=>archiveSelection54.add(asset.id));updateArchiveSelection54();};
  if($('[data-archive-clear54]'))$('[data-archive-clear54]').onclick=()=>{archiveSelection54.clear();updateArchiveSelection54();};
  updateArchiveSelection54();
  $$('[data-open-asset521]').forEach(b=>b.onclick=()=>openAsset521(b.dataset.openAsset521));
  $$ ('[data-import3]').forEach (e => e.onchange = () => importAssets3 (e.files, e.dataset.import3));
  $$ ('[data-picker3]').forEach (b => b.onclick = e => {
    e.preventDefault (); showPicker3 (b.dataset.picker3)
  });
  $$ ('[data-caption3]').forEach (e => e.oninput = () => {
    photoArray (e.dataset.caption3) [+ e.dataset.index].caption = e.value; changed (false)
  });
  $$ ('[data-photo-move3]').forEach (b => b.onclick = () => {
    moveIn (photoArray (b.dataset.photoMove3), + b.dataset.index, + b.dataset.dir); changed ()
  });
  $$ ('[data-unlink-photo3]').forEach (b => b.onclick = () => {
    photoArray (b.dataset.unlinkPhoto3).splice (+ b.dataset.index, 1); changed ()
  });
  $$ ('[data-unlink-file3]').forEach (b => b.onclick = () => {
    const o = ownerObject3 (b.dataset.unlinkFile3); o.attachments = o.attachments.filter (x => x !== b.dataset.id); changed ()
  });
  $$ ('[data-download-asset3]').forEach (b => b.onclick = e => {
    e.preventDefault (); const a = assetBy3 (b.dataset.downloadAsset3); if (a) downloadAsset521(a)
  });
  $$ ('[data-delete-asset3]').forEach (b => b.onclick = () => deleteAsset3 (b.dataset.deleteAsset3));
  $$ ('[data-attach-asset3]').forEach (b => b.onclick = () => showAttach3 (b.dataset.attachAsset3));
  if ($ ('#packageName3')) $ ('#packageName3').oninput = e => {
    ctx.state.filePackageName = e.target.value;
    scheduleSave ()
  };
}
export { bindMaterialsControls };

let openedAssetURL521=null,assetOpenSequence521=0;
async function openAsset521(id){
 const asset=assetBy3(id);if(!asset)return;
 const token=++assetOpenSequence521;
 let dialog=$('#assetViewer521');if(!dialog){dialog=document.createElement('dialog');dialog.id='assetViewer521';document.body.append(dialog);}
 const cleanup=()=>{if(openedAssetURL521)URL.revokeObjectURL(openedAssetURL521);openedAssetURL521=null;};cleanup();
 dialog.replaceChildren();const title=document.createElement('h2'),status=document.createElement('p'),close=document.createElement('button');title.textContent=asset.name;status.textContent='正在读取原始文件…';close.textContent='关闭';close.onclick=()=>dialog.close();dialog.append(title,status,close);dialog.onclose=()=>{assetOpenSequence521++;cleanup();dialog.replaceChildren();};if(!dialog.open)showQichengDialog(dialog);
 try{const blob=await storage.assetBlob(asset);if(token!==assetOpenSequence521||!dialog.open)return;
  if(blob.type.startsWith('image/')){openedAssetURL521=URL.createObjectURL(blob);const img=document.createElement('img');img.alt=asset.name;img.style.cssText='max-width:100%;max-height:70vh;object-fit:contain';img.src=openedAssetURL521;dialog.insertBefore(img,close);await img.decode();status.textContent='原图 · '+formatSize3(blob.size);}
  else if((blob.type.startsWith('text/')||/\.(json|md|csv)$/i.test(asset.name))&&blob.size<=2*1024*1024){const pre=document.createElement('pre');pre.style.cssText='white-space:pre-wrap;max-height:65vh;overflow:auto';pre.textContent=await blob.text();if(token!==assetOpenSequence521)return;dialog.insertBefore(pre,close);status.textContent='原始文件 · '+formatSize3(blob.size);}
  else{openedAssetURL521=URL.createObjectURL(blob);const link=document.createElement('a');link.href=openedAssetURL521;link.download=asset.name;link.textContent='保存原文件后使用设备应用打开';dialog.insertBefore(link,close);status.textContent='此类型请使用设备应用打开 · '+formatSize3(blob.size);}
 }catch(error){if(token===assetOpenSequence521)status.textContent='无法打开文件：'+error.message;}
}
export {openAsset521};
