import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {accessPolicyPath,initialAccessPolicy,validateAccessPolicy,allowsAccessName} from '../js/access-policy.js';

const policy = mode=>validateAccessPolicy({mode,blacklist:['  受限测试  '],whitelist:['许可测试','受限测试']});
test('three access modes use exact trimmed names and keep independent lists',()=>{
  assert.deepEqual(['open','blacklist','whitelist'].map(mode=>
    ['  受限测试 ','许可测试','陌生测试','   '].map(name=>allowsAccessName(policy(mode),name))),[
    [true,true,true,false],[false,true,true,false],[true,true,false,false]
  ]);
  assert.deepEqual(policy('open').blacklist,['受限测试']);
  assert.equal(allowsAccessName(policy('whitelist'),'许可 测试'),false);
});

test('invalid or duplicate entries cannot enter a validated policy',()=>{
  const empty = {mode:'whitelist',blacklist:[],whitelist:[]};
  for (const change of [
    {mode:'auto'}, {blacklist:null}, {whitelist:[' ']}, {whitelist:[' a ','a']}, {whitelist:[{name:'a'}]}
  ]) assert.throws(()=>validateAccessPolicy({...empty,...change}));
  assert.equal(allowsAccessName(validateAccessPolicy(empty),'a'),false);
});

test('live access file is independent of the immutable program and learning manifests',async()=>{
  const json=async path=>JSON.parse(await readFile(new URL('../'+path,import.meta.url)));
  const live=await json(accessPolicyPath);
  assert.deepEqual(validateAccessPolicy(live),live);
  assert.deepEqual(initialAccessPolicy,{mode:'open',blacklist:[],whitelist:[]});
  const assets=await json('data/static-resources.json');
  assert.equal(assets.assets.includes(accessPolicyPath),false);
  assert.equal(assets.hashes[accessPolicyPath],undefined);
  const resources=await json('data/resources/manifest.json');
  assert.equal(resources.resources.some(row=>row.url==='access-ratify.json'),false);
  const admin=await readFile(new URL('../dev/access-admin.html',import.meta.url),'utf8');
  const source=await readFile(new URL('../js/access-policy.js',import.meta.url),'utf8');
  assert.equal(admin.match(/<script id="access-policy-source">\s*([\s\S]+?)\s*<\/script>/)[1],
    source.replace(/^export\s*\{[^}]*\};\s*$/m,'').trim());
});
