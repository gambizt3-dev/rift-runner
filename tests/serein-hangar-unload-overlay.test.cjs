const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
test('hangar uses an anchored, non-blocking stock overlay without changing the cockpit tally',()=>{
 const page=read('index.html');
 assert.match(page,/#hangar-unload-slot\{position:absolute;[^}]*inset-block-start:clamp\(14px,4vw,22px\);inset-inline-start:50%;[^}]*width:min\(280px,[^}]*pointer-events:none/);
 assert.match(page,/#hangar-unload-slot #supply-unload-retry:not\(\[hidden\]\)\{pointer-events:auto;min-height:44px\}/);
 assert.match(page,/id="player-hangar-view"[^>]*>\s*<div id="hangar-unload-slot"><\/div>\s*<figure/);
 assert.match(read('game.js'),/const host=inHangar\?document\.getElementById\('hangar-unload-slot'\):supplyHud/);
});
test('only the main menu can show and launch an unlocked replay, using the same no-reward route',()=>{
 const page=read('index.html'),g=read('game.js');
 const replay=page.indexOf('id="mission-replay-tab"');
 assert.ok(replay>page.indexOf('id="main-menu"')&&replay<page.indexOf('id="arena-screen"'));
 assert.ok(replay<page.indexOf('<dialog id="hangar"'));
 const v={state:'menu',mainScreen:{hidden:false},hangarDialog:{open:false},cockpitSession:null,boarding:null,missionReplayTab:{},supplyOrder:()=>v.saved,document:{hidden:false},routeParked:false,returnFlightToCarrier:false,currentCharacterGeneration:()=>1,stageSupplyRun(...a){v.launched=a;return true;},missionReplayNote:{},unlockAudio(){},syncArrivalControls(){},liveFocus(){},sereinReplayLaunch:{addEventListener(_,fn){v.launch=fn;}}};
 vm.createContext(v);vm.runInContext(g.slice(g.indexOf('function sereinReplayUnlocked()'),g.indexOf('const supplyArrived=')),v);
 const refresh=()=>vm.runInContext('refreshMissionReplay()',v);
 refresh();assert.equal(v.missionReplayTab.hidden,true);
 v.saved={acceptedAt:111,victoryAt:222,lodgedAt:333};
 v.hangarDialog.open=true;refresh();v.launch({isTrusted:true});assert.equal(v.launched,undefined);assert.equal(v.missionReplayTab.hidden,true);
 v.hangarDialog.open=false;refresh();assert.equal(v.missionReplayTab.hidden,false);
 v.launch({isTrusted:true});assert.deepEqual(v.launched,[1,111,true]);assert.equal(vm.runInContext('returnFlightToCarrier',v),true);
});
