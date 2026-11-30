const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(process.env.RIFT_TEST_GAME||require('node:path').join(__dirname,'../game.js'),'utf8');
function slice(start,end){const i=code.indexOf(start),j=code.indexOf(end,i);a.ok(i>=0&&j>i,start);return code.slice(i,j);}
test('Serein moves north within fixed map bounds, preserving the south entry and room to fly back',()=>{
 const run=code=>vm.runInContext(code,cx);
 const cx=vm.createContext({});
 run(slice('function supplyInterestLayout','function supplyInterestCamera'));
 run("const serein=supplyInterestLayout('serein-resupply',900,600), other=supplyInterestLayout('different-port',900,600);");
 a.equal(run('serein.y'),-40);
 a.equal(run('other.y'),600);
 a.equal(run('serein.bounds.bottom-serein.y'),3040);
 a.equal(run('serein.southExitY-serein.y'),2750);
 a.equal(run('supplyInterestEntry(serein,"south").y'),2664);
 a.equal(run('supplyInterestEntry(serein,"south").aim'),-Math.PI/2);
 a.ok(run('supplyInterestEntry(serein,"north").y>serein.bounds.top'));
 a.equal(run('other.southExitY'),null);
});
test('same silent fighter waits clear of the airlock, joins and crosses into fleet space',()=>{
 const fighter={displayName:'Pegasus · Rift-3 Escort'},ship={phase:'docked'},sortie={sereinEscort:fighter,approach:{exitEdge:'north'}};
 const zone={x:0,y:0,angle:0,unit:1.75,outer:773.5,southExitY:2750,gateHalf:192.5,cargo:true,docked:true,departedCargoBerth:true,sortie,ship,mode:{supplyRun:true},bounds:{top:0,bottom:2048,left:0,right:2048}};
 const ctx=vm.createContext({state:'play',supplyZone:zone,capitalShip:null,p:{x:820,y:0,vx:0,vy:0,speed:120,r:22},document:{hidden:false,getElementById:()=>null},elapsed:0,
  supplyWorld:(z,x,y)=>({x:x+z.x,y:y+z.y}),supplyLocal:(z,x,y)=>({x:x-z.x,y:y-z.y}),headingDelta:(a,b)=>b-a,clamp:(a,l,h)=>Math.min(h,Math.max(l,a)),
  sereinCinema:()=>null,arena:{...zone.bounds},flightMode:null,pendingCarrierSortie:null,arenaScreen:null,tileDirections:{north:[0,-1]},
  tileArrivalPoint:()=>({x:1024,y:62}),snapAim:a=>ctx.p.aim=a,layout(){},syncArenaMusic(){},clearInput(){},syncArrivalControls(){},updateHud(){},updateSupplyHud(){},liveFocus(){},
  stopSupplyApproachVoice(){},stopSupplyTrafficVoice(){},stopSupplyDockVoice(){throw Error('Tessa cut off across boundary');},captureFleetBackdropOnEntry(){},fetchSupplyStock(){}
 });
 const run=s=>vm.runInContext(s,ctx);
 run(slice('const sereinReturnHold=','function beginSereinDeparture')+slice('function leaveSupplyZone','function atSupplyAirlock'));
 run('stageSereinReturnEscort(supplyZone)');a.equal(zone.returnEscort.fighter,fighter);a.equal(run('activeSereinEscort()'),null);
 zone.docked=false;ctx.p.x=zone.outer+32*zone.unit;run('updateSereinReturnEscort(.016)');a.equal(run('activeSereinEscort()'),fighter);a.equal(zone.returnEscort.joined,false);a.ok(fighter.x>zone.outer);
 ctx.p.x=zone.outer+114*zone.unit;run('updateSereinReturnEscort(.016)');a.equal(zone.returnEscort.joined,false,'no rendezvous next to the airlock');
 a.equal(run('sereinReturnGateReady(supplyZone,sereinReturnExit(supplyZone))'),false,'cannot skip the join');
 ctx.p.x=fighter.x+12;ctx.p.y=fighter.y;run('updateSereinReturnEscort(.016)');a.equal(zone.returnEscort.joined,true);
 a.equal(run('sereinReturnGateReady(supplyZone,{...sereinReturnExit(supplyZone),y:supplyZone.southExitY-1})'),false,'the return route extends beyond the escort');
 a.equal(run('sereinReturnGateReady(supplyZone,{x:supplyZone.outer+735*supplyZone.unit,y:0})'),false,'old exit is now part of the flight');
 const atNewExit='sereinReturnGateReady(supplyZone,sereinReturnExit(supplyZone))';
 a.equal(run(atNewExit),true,'unvoiced returns need no radio wait');
 zone.farewell={departureVoice:true};a.equal(run(atNewExit),false,'a fast pilot cannot cut off the farewell');
 zone.farewell.hotMic=true;a.equal(run(atNewExit),false,'do not skip the hot mic');
 zone.farewell.apology=true;a.equal(run(atNewExit),false,'wait until Tessa finishes speaking, not just until the apology starts');
 zone.farewell.closed=true;a.equal(run(atNewExit),true,'leave at the next physics step without crossing the line again');
 a.equal(run('sereinReturnGateReady(supplyZone,{...sereinReturnExit(supplyZone),x:sereinReturnExit(supplyZone).x+321*supplyZone.unit})'),false,'pilot still needs the exit corridor');
 run('leaveSupplyZone(supplyZone)');
 a.equal(ctx.capitalShip,ship);a.equal(run('activeSereinEscort()'),fighter);a.equal(ship.supplyDepartureRadio.farewell,zone.farewell);
 ctx.p.y+=180;const start=fighter.y;run('updateSereinReturnEscort(.16)');a.ok(fighter.y>start);
 ship.phase='docked';run('updateSereinReturnEscort(.016)');a.equal(ship.sereinReturnEscort,undefined);a.ok(!run('activeSereinEscort()'));
 a.match(code,/z\.departedCargoBerth=true;\s*stageSereinReturnEscort\(z\);\s*beginSupplyFarewell\(z\);/);
});
test('departure radio plays every recording in order across boundary and resumes the same clip',()=>{
 const events=[],zone={departedCargoBerth:true,trafficVessel:'Pegasus'},cue=(file,seconds)=>({file,seconds});
 const src={farewell:cue('Serein-Farewell.mp3',11.075875),'hot-mic':cue('Serein-Hot-Mic-Angry-Man.mp3',5.746939),apology:cue('Tessa-Serein-Hot-Mic-Apology.mp3',7.079125)};
 const cx=vm.createContext({zone,document:{hidden:false,getElementById:()=>null},elapsed:0,elapsed:0,soundOn:true,master:{},landingRequest:null,capitalShip:null,audio:{},Image:class{},window:{},
  battleAudioOpen:()=>true,playPreparedSupplyRadio:(file,end,gain,offset)=>{const voice={paused:false,ended:false,currentTime:offset,pause(){this.paused=true;},end(){this.ended=true;end(this);}};events.push({file,voice,gain,offset});return voice;},
  playSupplyRadioCue:(req,phase,z,open)=>cx.playSupplyDockVoice(req,'./'+src[phase].file,src[phase].seconds,open,phase==='hot-mic'?.4:.92)
 });
 const run=s=>vm.runInContext(s,cx);
 run(slice('let supplyDockVoice=null;','function beginSupplyFarewell')+slice('function beginSupplyFarewell','function advanceSupplyDockRadio'));
 run('beginSupplyFarewell(zone)');a.equal(events[0].file,'./Serein-Farewell.mp3');
 events[0].voice.currentTime=2.5;run('stopSupplyDockVoice(true);elapsed=3;advanceSupplyHotMic(zone)');
 a.equal(events[1].file,events[0].file);a.equal(events[1].offset,2.5);
 cx.returnZone={departedCargoBerth:true,trafficVessel:zone.trafficVessel,farewell:zone.farewell};
 events[1].voice.end();run('advanceSupplyHotMic(returnZone);elapsed=returnZone.farewell.complaintAt;advanceSupplyHotMic(returnZone)');
 a.equal(events[2].file,'./Serein-Hot-Mic-Angry-Man.mp3');a.equal(events[2].gain,.4);
 events[2].voice.end();run('advanceSupplyHotMic(returnZone);elapsed=returnZone.farewell.apologyAt;advanceSupplyHotMic(returnZone)');
 a.equal(events[3].file,'./Tessa-Serein-Hot-Mic-Apology.mp3');
 events[3].voice.end();run('advanceSupplyHotMic(returnZone);advanceSupplyHotMic(returnZone)');a.equal(zone.farewell.closed,true);a.equal(events.length,4);
});
test('Leena warns on the return flight before a temporary port-side spawn passes',()=>{
 const copy={textContent:''},card={hidden:true,querySelector:()=>copy};
 const actor={leenaReadyAt:10};
 const ship={phase:'flight',sereinReturnEscort:actor,supplyDepartureRadio:{farewell:{replyAt:20}}};
 const cx=vm.createContext({flightMode:{supplyRun:true},capitalShip:ship,supplyZone:{},elapsed:15,state:'play',
  p:{x:450,y:450,vx:71,vy:45},arena:{left:0,right:1200,top:0,bottom:1200},cargoBayOn:()=>false,
  document:{hidden:false,getElementById:()=>card},civilianFreighter:{id:'civ'},smoothBerth:x=>Math.min(1,Math.max(0,x)),
  landingRequest:null,supplyDockVoice:null,battleAudioOpen:()=>true,isAudibleRecording:()=>true,
  readySupplyRadio:()=>({buffer:cx.audioReady?{}:null}),window:{},master:{},
  playPreparedSupplyRadio:(src,finish)=>{a.equal(src,'./serein-leena-pegasus-load.mp3');cx.voiceEnd=finish;return {duration:5.799125,pause(){}};}
 });
 const run=s=>vm.runInContext(s,cx);
 run(slice('const leenaTrafficCard=','function activeSereinEscort'));
 run('updateSereinLeenaTraffic()');a.equal(actor.leena,undefined);
 run('supplyZone=null;updateSereinLeenaTraffic()');a.equal(actor.leena,undefined,'Tessa still on the channel');
 run('elapsed=20;updateSereinLeenaTraffic()');a.equal(actor.leena,undefined,'wait for the whole farewell exchange');
 ship.supplyDepartureRadio.farewell.closed=true;run('updateSereinLeenaTraffic()');a.equal(card.hidden,true,'wait briefly for voice');a.equal(actor.leena,undefined);
 cx.audioReady=true;run('updateSereinLeenaTraffic()');a.equal(card.hidden,false);a.ok(actor.leena.audio);a.ok(actor.leena.warnUntil>25.79);a.match(copy.textContent,/Heads up, freighter/);
 a.doesNotMatch(copy.textContent,/Leena/); const {x,y,dx,dy}=actor.leena;const px=x-cx.p.x,py=y-cx.p.y;
 a.ok(Math.abs(px*dx+py*dy-180)<1e-8);a.ok(Math.abs(px*dy-py*dx-91)<1e-8);
 const early=run('sereinLeenaTrafficCraft(capitalShip.sereinReturnEscort,20.4)'),late=run('sereinLeenaTrafficCraft(capitalShip.sereinReturnEscort,23)');
 a.equal(early.x,x);a.ok(late.x<x&&late.y<y);a.equal(late.art,'civ');a.ok(!Object.hasOwn(late,'id'));
 run('elapsed=34;updateSereinLeenaTraffic()');a.equal(card.hidden,true);a.deepEqual(Object.keys(actor.leena),['done']);
 run('elapsed=36;updateSereinLeenaTraffic()');a.equal(run('sereinLeenaTrafficCraft(capitalShip.sereinReturnEscort,elapsed)'),null);
});
