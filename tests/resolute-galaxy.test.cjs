const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const source=read('galaxy-map.js');
function load(){
 const worldW=2400,tiles={reach:{col:0},frontier:{col:1}};
 const box=vm.createContext({worldW,tiles,escortDestination:'bifrost',escortMode:'returning',
  escortCarrier:id=>id==='bifrost'?{x:578,y:200,sector:'reach'}:{x:100,y:300,sector:'reach'},
  escort:{mode:'returning',x:100,y:200,sector:'reach'},escortPatrolClock:0,escortDepartureClock:0});
 const segment=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
 vm.runInContext(segment('const escortSpeed=', 'let escortRidePing=')+segment('function stepEscort(', 'const escortPanel=')+
   segment('function escortLegDistance(', 'function advanceEscortPatrol(')+
   '\nglobalThis._test={pace:escortSpeed,step:stepEscort,estimate:escortRideEstimate};',box);
 return box._test;
}
test('Resolute travels at 44 units per second and the ETA follows the same pace',()=>{
 const {pace,step,estimate}=load();
 assert.equal(pace,44);
 const dest={x:578,y:200,sector:'reach'},craft={mode:'returning',x:100,y:200,sector:'reach'};
 assert.equal(estimate(),10);
 step(craft,dest,2);assert.equal(craft.x,188);assert.equal(craft.y,200);
 assert.equal(craft.heading,90);
 step(craft,dest,8);assert.equal(craft.x,540);
 assert.equal(step(craft,dest,.1),true);assert.equal(craft.attachedTo,'bifrost');
});
test('sprite points toward all cardinal and diagonal travel headings, including crossing a sector',()=>{
 const {step}=load();
 for(const [x,y,heading] of [[0,-1,0],[1,-1,45],[1,0,90],[1,1,135],[0,1,180],[-1,1,225],[-1,0,270],[-1,-1,315]]){
  const craft={mode:'independent',x:500,y:500,sector:'reach',target:{x:500+x*100,y:500+y*100,sector:'reach'}};
  step(craft,null,1);assert.equal(craft.heading,heading);
 }
 const craft={mode:'independent',x:2390,y:410,sector:'reach',target:{x:90,y:410,sector:'frontier'}};
 step(craft,null,1);assert.equal(craft.sector,'frontier');assert.equal(craft.x,34);assert.equal(craft.heading,90);
 assert.match(source,/nearView=viewMode==='ship'\|\|viewMode==='local'/);
 assert.match(source,/if\(nearView\)changed\(escortChibi,'transform','rotate\('/);
 assert.match(source,/admiralMedallion\(escortFace/);
 assert.match(read('galaxy-map.html'),/galaxy-map\.js\?v=smooth-travel-backdrop-1/);
});

test('recall is available at either carrier only when Resolute is away or a passage was interrupted',()=>{
 const text=read('game.js'),a=text.indexOf('function canCallResolute()'),b=text.indexOf('function resolutePassageDestination',a);
 const pegasusCapital={},bifrostCapital={},notice={},button={addEventListener(t,f){this.fn=f;}},calls=[],origin='https://game.test',frame={};
 const ctx=vm.createContext({
  pegasusCapital,bifrostCapital,resoluteCallButton:button,state:'play',flightMode:{id:'free-flight'},document:{hidden:false},
  routeParked:false,transferTransit:null,supplyZone:null,onlineBattle:false,onlineMatch:false,
  capitalShip:{vessel:pegasusCapital,phase:'flight'},p:{hp:50},
  currentCapitalId:c=>c.vessel===pegasusCapital?'rift-carrier':'bifrost',
  vesselName:id=>id==='bifrost'?'Bifrost':'Pegasus',
  rn002Detached:()=>ctx.detached,rn002CarrierId:()=>ctx.attached,detached:false,attached:'rift-carrier',rn002ArmadaPreview:null,
  showGalaxyView(label,from,url){calls.push({label,url});ctx.transferTransit={ready:true,from};return true;},
  window:{location:{origin},RiftGalaxyState:{watch:id=>({sample:()=>({id,sector:'reach',x:15,y:30,phase:'holding'})})}},
  transferTitle:{},transferAbort:{},transferStatus:notice,transferChart:{contentWindow:frame},
  writeResolutePassageArmada(data){ctx.saved=data;},
  closeGalaxyTransfer(){ctx.transferTransit=null;},syncArrivalControls(){},liveFocus(){},resolutePassageStatus:()=>null
 });
 vm.runInContext(text.slice(a,b),ctx);
 assert.equal(ctx.canCallResolute(),false);
 ctx.attached='bifrost';assert.equal(ctx.canCallResolute(),true);
 button.fn({isTrusted:false});assert.equal(calls.length,0);
 button.fn({isTrusted:true});assert.match(calls.at(-1).url,/vessel=bifrost&to=rift-carrier/);
 assert.match(ctx.transferTitle.textContent,/Pegasus/);assert.equal(ctx.canCallResolute(),false);
 const arrival=(originId,target)=>ctx.receiveResoluteCall({origin,source:frame,data:{type:'rift-resolute-passage',vessel:'RN:002',phase:'arrived',origin:originId,target}},ctx.transferTransit);
 arrival('bifrost','rift-carrier');assert.equal(ctx.saved.attachedTo,'rift-carrier');assert.equal(ctx.saved.persistent,true);
 assert.match(ctx.capitalShip.transferNotice,/Pegasus/);
 ctx.capitalShip={vessel:bifrostCapital,phase:'flight'};ctx.attached='rift-carrier';
 button.fn({isTrusted:true});assert.match(calls.at(-1).url,/vessel=rift-carrier&to=bifrost/);
 arrival('rift-carrier','bifrost');assert.equal(ctx.saved.attachedTo,'bifrost');
 ctx.attached='bifrost';ctx.detached=true;assert.equal(ctx.canCallResolute(),true);
 ctx.onlineBattle=true;assert.equal(ctx.canCallResolute(),false);
});

test('call resumes a detached corvette at its saved position but does not borrow an attached carrier position',()=>{
 const a=source.indexOf('const escortKey='),b=source.indexOf(' function stepEscort(',a);
 for(const mode of ['returning','independent','escorting']){
  const record={id:'RN:002',mode,attachedTo:'bifrost',x:395,y:400,sector:'reach',target:null,savedAt:Date.now()};
  const ctx=vm.createContext({
   escortId:'RN:002',escortOrigin:'bifrost',pegasusId:'rift-carrier',bifrostId:'bifrost',
   escortTest:true,escortRide:true,escortCall:true,tiles:{reach:{}},worldW:1000,north:0,south:1000,
   window:{localStorage:{getItem:()=>JSON.stringify(record)},addEventListener(){}}
  });
  vm.runInContext(source.slice(a,b)+'\nglobalThis.snapshot=escort;globalThis.resumed=escortResumingCall;',ctx);
  assert.equal(ctx.resumed,mode!=='escorting');
  assert.equal(ctx.snapshot.x,mode==='escorting'?0:395);
  assert.equal(ctx.snapshot.mode,mode==='escorting'?'escorting':'returning');
 }
});

test('Ship is a tighter fixed view than Local, with larger ship art',()=>{
 const config=source.slice(source.indexOf('const fixedViewSpan='),source.indexOf('const overviewCards='));
 for(const [width,height] of [[390,700],[1200,740]]){
  const {spans,art}=vm.runInNewContext(config+
   '({spans:["ship","local","region"].map(mode=>width/(fixedScale(mode)*1.15)),art:nearShipArt})',
   {width,height,worldW:2400,worldH:1250,project:n=>n*1.15});
  assert.ok(spans[1]>spans[0]*4);
  assert.ok(spans[2]>spans[1]);
  assert.ok(art.ship>art.local);
 }
});

test('travel backdrop has smooth bounded parallax independent of chart zoom',()=>{
 const start=source.indexOf('function travelBackdropOffset(');
 const offset=vm.runInNewContext('('+source.slice(start,source.indexOf(' function paintTravelBackdrop()',start)).trim()+')');
 const mapWidth=430,mapHeight=710;
 const dx=44/60;
 const sky=offset(dx,0,mapWidth,mapHeight,.18)[0],nebula=offset(dx,0,mapWidth,mapHeight,.055)[0];
 assert.ok(sky>nebula&&nebula>0&&sky<.14);
 const before=offset(2399.9,0,mapWidth,mapHeight,.18)[0];
 const after=offset(2400+.1,0,mapWidth,mapHeight,.18)[0];
 assert.ok(after>=before&&after-before<.037);
 const [rx,ry]=offset(1e6,-1e6,mapWidth,mapHeight,.18);
 assert.ok(rx<mapWidth*.22&&Math.abs(ry)<mapHeight*.22);
});
