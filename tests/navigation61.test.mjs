import assert from 'node:assert/strict';
import test from 'node:test';
import {setup} from './support.mjs';

await setup();
const {ctx}=await import('../js/state.js');
const {NAV3}=await import('../js/constants.js');
const {canonicalRoute61,knownRoute61,navCenter61,routeHref61,routeFromHash61,routePath61}=await import('../js/navigation61.js');

test('navigation hashes round-trip existing routes, legacy aliases and encoded detail routes',()=>{
  const legacy=[...NAV3.flatMap(group=>group.items.map(([route])=>route)),'backup','studio','learning-stats','school:北京大学'];
  const modern=['settings:storage','files:item/file-1','my-resumes:item/file-1','images:folder/~','question-bank:pack/bank/source',
    'question:bank/question','reading-book:'+encodeURIComponent('故乡 / 鲁迅'),'introduction:script-id'];
  for(const route of [...legacy,...modern]) {
    assert.equal(knownRoute61(route),true,route);
    assert.equal(routeFromHash61(routeHref61(route)),route);
  }
  for(const route of ['settings:bogus','question:one','files:item/%broken','<script>','javascript:alert(1)']) {
    assert.equal(routeFromHash61(routeHref61(route)),null);
  }
  assert.equal(routeFromHash61('#review53-profile'),null);
  assert.equal(canonicalRoute61('learning-stats'),'practice-dashboard');
  assert.equal(canonicalRoute61('backup'),'settings:importexport');
});

test('path parents depend on record ownership and use localized display names',()=>{
  ctx.state={uiLang:'en'};
  const state={assets:[{id:'file-1',folderId:'folder-1',name:'Interview notes.pdf'}],
    assetFolders:[{id:'folder-1',name:'Interview materials'}]};
  const labels=(route,extra)=>routePath61(route,{state,...extra}).map(item=>item.label);
  assert.deepEqual(labels('files:item/file-1'),['Materials','Files','Interview materials','Interview notes.pdf']);
  assert.deepEqual(labels('files:item/missing'),['Materials','Files','File details']);
  assert.deepEqual(labels('calendar'),['Learning center','Study plan','Calendar']);
  assert.deepEqual(labels('safety60'),['Settings','Data & storage','Backup & recovery']);
  assert.equal(navCenter61('practice-dashboard'),'explore');
});
