'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const css=read('index.html').split('/* Arcade portrait only:')[1].split('/* Fleet actions')[0];
test('a portrait touch Arcade cockpit puts the original selectable weapons in the battlefield row',()=>{
 assert.match(css,/orientation:portrait/);
 assert.match(css,/:not\(\[data-arcade-turret\]\):has\(#move-pad\[data-arcade\]\)/);
 assert.match(css,/#flight-canopy:not\(\[hidden\]\)\{\s*margin-block-start:0/);
 assert.match(css,/#flight-action-strip\{\s*display:contents/);
 assert.match(css,/position:absolute;grid-area:1 \/ 1 \/ 2 \/ 2/);
 assert.match(css,/pointer-events:none/);assert.match(css,/min-height:44px;[^}]*pointer-events:auto/);
 assert.match(css,/:has\(#arcade-dock-action:not\(\[hidden\]\)\)/);
 for(const id of ['gun-blaster','gun-ballistic'])assert.equal(read('index.html').split('id="'+id+'"').length,2);
});
test('first contact suspense has a stronger start and the same tail and pacing',()=>{
 const js=read('game.js'),ramps=[],starts=[],timings=[];
 const param={setValueAtTime:(...x)=>timings.push(x),linearRampToValueAtTime:(...x)=>ramps.push(x)};
 const run={phase:'approach',nextWave:1,until:7.8},audio={currentTime:2,
  createBufferSource:()=>({connect(){},start:(...x)=>starts.push(x)}),
  createGain:()=>({gain:param,connect(){}})};
 const ctx={audio,arcadeRun:run,eventFxContext:audio,master:{},voices:new Set(),eventFxBuffers:new Map([['player',{duration:1.59}]]),
  battleAudioOpen:()=>true,arcadeRadioBusy:()=>false,mixArcadeMusic(){},arcadeFirstContactBeats:[7.85,6.35,4.85,3.35,1.85],elapsed:25};
 vm.createContext(ctx);
 for(const [start,end] of [['function playEventFx(','\nlet encounterCue='],['function stepArcadeAccent(','\n if(run.phase===\'rescue-reveal\')']]){
  const i=js.indexOf(start),j=js.indexOf(end,i);assert(i>=0&&j>i);
  vm.runInContext(js.slice(i,j)+(start.includes('Accent')?'\n}':''),ctx);
 }
 vm.runInContext('stepArcadeAccent(arcadeRun)',ctx);
 assert.deepEqual(starts,[[0,0,1.12]]);
 assert.equal(ramps[0][0],.43*1.35*1.55); assert(ramps[0][0]<1);
 assert.equal(ramps[1][0],.43*1.35);
 assert.equal(ramps[1][1],2.34);
 assert.equal(ramps[2][0],0);
 assert.equal(run.firstContactBeatsPlayed,1);
 assert.equal(run.firstContactBeatReady,26.44);
 ramps.length=0;
 vm.runInContext("playEventFx('player',1.35,1.12)",ctx);
 assert.equal(ramps[0][0],.43*1.35);
 assert.equal(ramps.length,2);
});
