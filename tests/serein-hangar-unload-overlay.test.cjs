const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
test('hangar uses an anchored, non-blocking stock overlay without changing the cockpit tally',()=>{
 const page=read('index.html');
 assert.match(page,/#hangar-unload-slot\{position:absolute;[^}]*inset-block-start:clamp\(14px,4vw,22px\);inset-inline-start:50%;[^}]*width:min\(280px,[^}]*pointer-events:none/);
 assert.match(page,/#hangar-unload-slot #supply-unload-retry:not\(\[hidden\]\)\{pointer-events:auto;min-height:44px\}/);
 assert.match(page,/id="player-hangar-view"[^>]*>\s*<div id="hangar-unload-slot"><\/div>\s*<figure/);
 assert.match(read('game.js'),/const host=inHangar\?document\.getElementById\('hangar-unload-slot'\):supplyHud/);
});

test('the completed Supply Run row in Add mission owns the replay action',()=>{
 const page=read('index.html'),g=read('game.js');
 assert.doesNotMatch(page,/id="mission-replay-tab"/);
 assert.match(page,/id="cockpit-mission-picker"[\s\S]*id="cockpit-quest-list"/);
 const createElement=tag=>({tag,children:[],append(...els){this.children.push(...els);},setAttribute(key,value){this[key]=value;},addEventListener(_,fn){this.click=fn;}});
 const session={generation:1,picker:'mission',orders:[{id:'vandul-scout-replay',replay:true},{id:'wingman',replay:true}]};
 const v={state:'menu',hangarDialog:{open:true,close(){this.open=false;}},cockpitSession:session,boarding:null,cockpitQuestList:{replaceChildren(...rows){this.rows=rows;}},supplyOrder:()=>v.saved,document:{hidden:false,createElement},routeParked:false,returnFlightToCarrier:false,currentCharacterGeneration:()=>1,cockpitIsBifrost:()=>v.bifrost,aboardGuestHangar:()=>false,cockpitQuestEntries:()=>[['Supply Run',v.saved?.lodgedAt?'Completed':'Ready to launch'],['Wing Rendezvous','Completed'],['Repillian Intercept','Completed','vandul-scout-replay'],['Wingman Qualification','Completed','wingman']],selectCockpitPlan(id,kind){if(session.picker===kind)v.selected=id;},stageSupplyRun(...a){v.launched=a;return true;},unlockAudio(){},syncArrivalControls(){},hangarLaunching:false};
 vm.createContext(v);vm.runInContext(g.slice(g.indexOf('function canReplaySupplyFromCockpit('),g.indexOf('const cockpitPlanKind=')),v);
 const render=()=>vm.runInContext('renderCockpitQuests(cockpitSession)',v);
 render();assert.deepEqual(v.cockpitQuestList.rows.map(r=>r.children.length),[0,0,2,2]);
 v.saved={acceptedAt:111,victoryAt:222,lodgedAt:333};render();
 const row=v.cockpitQuestList.rows[0],btn=row.children[1];
 assert.equal(row.children[0].textContent,'Supply Run · Completed');
 assert.equal(btn.textContent,'Do Mission Again');
 assert.equal(v.cockpitQuestList.rows[1].children.length,0);
 v.cockpitQuestList.rows[2].children[1].click({isTrusted:true});assert.equal(v.selected,'vandul-scout-replay');
 v.cockpitQuestList.rows[3].children[1].click({isTrusted:true});assert.equal(v.selected,'wingman');
 session.picker='mode';btn.click({isTrusted:true});assert.equal(v.launched,undefined);
 session.picker='mission';v.bifrost=true;btn.click({isTrusted:true});assert.equal(v.launched,undefined);
 v.bifrost=false;btn.click({isTrusted:true});assert.deepEqual(v.launched,[1,111,true]);assert.equal(v.hangarLaunching,true);assert.equal(v.hangarDialog.open,false);
});

test('completed combat orders cannot be preselected via a direct Hangar or launch URL',()=>{
 const g=read('game.js'),progress={intercept:{victoryAt:9},wingman:{lodgedAt:12},ace:{acceptedAt:3}};
 const v={window:{RiftMissions:{getIntercept:()=>progress.intercept,getQualification:id=>progress[id]}}};
 vm.createContext(v);vm.runInContext(g.slice(g.indexOf('function isCompletedDirectOrder('),g.indexOf('function enterLinkedCarrierRoute(')),v);
 assert.equal(v.isCompletedDirectOrder('intercept'),true);assert.equal(v.isCompletedDirectOrder('wingman'),true);
 assert.equal(v.isCompletedDirectOrder('ace'),false);assert.equal(v.isCompletedDirectOrder(null),false);
 assert.match(g,/preferredHangarOrder=outsideReplay\?null:routeOrder;\s*if\(outsideReplay\)mode=null/);
 assert.match(g,/orders\.filter\(o=>!o\.replay&&cockpitPlanKind\(o\)===kind/);
 assert.match(g,/if\(!order\|\|order\.victoryAt\)return null;\s*const id='intercept'/);
 assert.match(read('carrier-bridge.js'),/launch\.hidden=isWing\?!mission\?\.completedAt:!combat\|\|!mission\|\|!!mission\.victoryAt/);
});
test('Hangar tally waits five seconds, then fades and hides; a new completion gets its own peek',()=>{
 const g=read('game.js'),v={};
 vm.createContext(v);vm.runInContext(g.slice(g.indexOf('function hangarUnloadVisibility('),g.indexOf('function syncSupplyUnloadDisplay(')),v);
 const job={landingRollAt:null},view=(prior,phase,ms,forJob=job)=>v.hangarUnloadVisibility(prior,forJob,phase,ms);
 let x=view(null,'unloading',100);
 assert.equal(view(x.next,'unloading',5099).fading,false);
 assert.equal(view(x.next,'unloading',5100).fading,true);
 assert.equal(view(x.next,'rolling',5100).fading,false);
 assert.equal(view(x.next,'rolling',5599).hidden,false);
 assert.equal(v.hangarUnloadVisibility(x.next,job,'unloading',6000,true).hidden,false);
 assert.equal(view(x.next,'unloading',5600).hidden,true);
 assert.equal(view(x.next,'failed',6000).hidden,false);
 x=view(x.next,'done',7000);assert.equal(x.hidden,false);
 assert.equal(view(x.next,'done',12500).hidden,true);
 assert.equal(view(null,'done',13000).hidden,false);
 assert.match(read('index.html'),/supply-unload-tally\[data-unload-fading\]\{opacity:0\}/);
});
