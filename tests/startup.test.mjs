import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {makeDocument,root,FakeFactory} from './support.mjs';
const launcher=await readFile(path.join(root,'js/launch.js'),'utf8');
const bootstrap=await readFile(path.join(root,'js/bootstrap.js'),'utf8');
function attachLauncherDocument(document,portable=false) {
 const attrs=new Map(portable ? [['data-qicheng-portable','']] : []);
 document.documentElement.hasAttribute=name=>attrs.has(name);
 document.documentElement.setAttribute=(name,value)=>attrs.set(name,value);
 const query=document.querySelector;
 document.querySelector=selector=>selector==='meta[name="qicheng-version"]'
   ? {getAttribute:()=> '6.0.2'}
   : query(selector);
 return attrs;
}
test('a rejected portable boot shows recovery and keeps the selected mode',async()=>{
 const document=makeDocument(), redirects=[], store=new Map([['qicheng-browser-mode','standard']]);
 const read=key=>store.get(key);
 const write=(key,value)=>store.set(key,value);
 const attrs=attachLauncherDocument(document,true);
 let detail;
 const context=vm.createContext({document,console,setTimeout:()=>0,clearTimeout(){},structuredClone,indexedDB:{},
  CSS:{supports:()=>true},crypto,localStorage:{getItem:read,setItem:write},sessionStorage:{getItem:read,setItem:write},
  location:{replace:url=>redirects.push(url)},QichengRecovery:failure=>detail=failure
 });
 context.window=context;
 new vm.Script(launcher).runInContext(context);
 const app=new vm.SyntheticModule(['boot'],function(){this.setExport('boot',async()=>{throw new Error('数据库无法打开');});},{context});
 await app.link(()=>{});
 await app.evaluate();
 await new vm.Script(bootstrap,{importModuleDynamically:()=>app}).runInContext(context);
 assert.equal(redirects.length,0);
 assert.equal(detail.message,'数据库无法打开');
 assert.equal(detail.mode,'standard');
 assert.equal(attrs.get('data-browser-mode'),'standard');
 assert.equal(read('qicheng-browser-mode'),'standard');
 assert.equal(JSON.parse(read('qicheng-startup-failure')).stage,'application');
});
test('exported standalone HTML executes without any network imports/resources and restores its embedded workspace',async()=>{
  const template=await readFile(path.join(root,'assets/editable-template.html'),'utf8');
  const input=JSON.parse(await readFile(path.join(root,'tests/fixtures/input.json'),'utf8'));
  const payload=JSON.stringify({id:'portable-fixture',draft:input}).replace(/</g,'\\u003c');
  const html=template.replace(/(<script id="qichengEmbedded" type="application\/json">)[\s\S]*?(<\/script>)/,(_,start,end)=>start+payload+end);
  const document=makeDocument();attachLauncherDocument(document,true);document.baseURI='file:///tmp/Qicheng-copy.html';document.documentElement.outerHTML=html;
  const program=html.match(/<script type="application\/qicheng-program" id="qichengPortableProgram">([\s\S]*?)<\/script>/)[1];
  const originalGet=document.getElementById;document.getElementById=id=>{
    if(id==='qichengEmbedded')return {textContent:payload};
    if(id==='qichengPortableProgram')return {textContent:program};
    return originalGet(id);
  };
  const query=document.querySelector;
  document.querySelector=selector=>selector==='[data-startup-recovery]'?{}:query(selector);
  const create=document.createElement;
  document.createElement=name=>name==='script'?{remove(){}}:create(name);
  document.head={appendChild(script){new vm.Script(script.textContent).runInContext(context);}};
  const window={addEventListener(){},removeEventListener(){},scrollTo(){},scrollBy(){},matchMedia:()=>({matches:false})};let network=0;
  const failures=new Map();
  const local=new Map([['qicheng-access-profile:qicheng-v4-copy-portable-fixture',JSON.stringify({
    initialized:true,name:'Synthetic fixture',grade:'Grade 12',school:'Fixture school'
  })]]);
  const context=vm.createContext({window,self:window,document,HTMLElement:document.body.constructor,crypto,
    localStorage:{getItem:key=>local.get(key)??null,setItem:(key,value)=>local.set(key,String(value))},
    sessionStorage:{setItem:(key,value)=>failures.set(key,value),removeItem:key=>failures.delete(key)},indexedDB:new FakeFactory(),innerWidth:1280,innerHeight:900,console,Blob,File,URL,DOMException,
    Uint8Array,Uint16Array,Uint32Array,Int16Array,ArrayBuffer,DataView,TextDecoder,TextEncoder,AbortController,atob,btoa,structuredClone,
    FontFace:class{load(){return Promise.resolve(this);}},navigator:{onLine:false,userAgent:'Node test harness'},location:{reload(){}},
    setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},requestAnimationFrame:fn=>fn(),matchMedia:()=>({matches:false}),fetch:()=>{network++;throw new Error('network forbidden');}});
  context.window=context;context.self=context;Object.assign(context,window);
  for(const [,attrs,source] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) if(!attrs)new vm.Script(source).runInContext(context);
  const deadline=Date.now()+3000;
  while(!context.ResumeStudio&&Date.now()<deadline&&!failures.size)await new Promise(r=>setImmediate(r));
  assert.ok(context.ResumeStudio,failures.get('qicheng-startup-failure') || document.getElementById('app').innerHTML);
  assert.equal(context.ResumeStudio.getState().profile.name,input.profile.name);assert.equal(network,0);
  await context.ResumeStudio.go3('explore');assert.ok(document.getElementById('app').innerHTML.includes('学习中心'));
  await context.ResumeStudio.go3('classic:guanzi');assert.ok(document.getElementById('app').innerHTML.includes('id="guanzi-100"'));assert.ok(document.getElementById('app').innerHTML.includes('政平则人安；士教和'));
  assert.equal(network,0);
  for (const name of ['dropRecord','moveRecord','selectedPhotos','uploadBatch','v2Action','openSettings','translateUI','exportArchive3','normalizeAssets3','selectedAttachments3','chartValue3','selectedExams3']) assert.equal(typeof context.ResumeStudio[name],'function',name);
});
