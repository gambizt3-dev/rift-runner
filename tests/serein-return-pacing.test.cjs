const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(process.env.RIFT_TEST_GAME||__dirname+'/../game.js','utf8');
const part=(start,end)=>{
 const i=code.indexOf(start),j=code.indexOf(end,i);a.ok(i>=0&&j>i,start);
 return code.slice(i,j);
};
test('loaded launch adds southbound flight room once, and limits only the Serein return',()=>{
 const arena={bottom:2400},p={vx:0,vy:0,speed:150};
 const z={cargo:true,station:{id:'serein-resupply'},southExitY:2110,unit:1.75,outer:770,inner:430,x:0,y:-640,angle:0,berth:{x:650,y:0},lifting:{airlock:true},farewell:{closed:false}};
 const ctx=vm.createContext({arena,p,z,supplyLaunchPose:()=>({x:840,y:0,heading:0}),stageSereinReturnEscort(){},beginSupplyFarewell(){},supplyStationSpin:0,supplyRotate:(x,y)=>({x,y}),supplyWorld:(z,x,y)=>({x:z.x+x,y:z.y+y}),snapAim(){},liveFocus(){}});
 vm.runInContext(part('const sereinReturnHold=','const sereinReturnCarrierName=')+
  part('function releaseSupplyCraft(', 'const supplyCargoIcons=')+
  'globalThis.api={sereinReturnCruiseLimit,sereinReturnGateReady,releaseSupplyCraft};',ctx);
 const api=ctx.api,limit=api.sereinReturnCruiseLimit;
 a.equal(limit(z,150),null);
 api.releaseSupplyCraft(z);
 a.equal(limit(z,150),84);
 a.equal(limit(z,100),75);
 a.equal(limit({...z,visit:true},150),null);
 a.equal(limit({...z,cargo:false},150),null);
 a.equal(limit({...z,station:{id:'other'}},150),null);
 a.equal(limit(null,150),null);
 a.equal(z.southExitY,2730);
 a.equal(arena.bottom,3020);
 api.releaseSupplyCraft(z);
 a.equal(z.southExitY,2730);
 const edge={x:z.outer+370*z.unit,y:z.southExitY-z.y};
 a.equal(api.sereinReturnGateReady(z,edge),false);
 z.returnEscort={joined:true};
 a.equal(api.sereinReturnGateReady(z,edge),false);
 z.farewell.closed=true;
 a.equal(api.sereinReturnGateReady(z,{...edge,y:edge.y-1}),false);
 a.equal(api.sereinReturnGateReady(z,edge),true);
 a.match(code,/if\(returnCruise!==null\)capVelocity\(p,returnCruise\);\n const travelY=p.vy\*dt;/);
});
test('Leena enters on the left and takes her time steering clear of the two ships',()=>{
 const smoothBerth=x=>{const c=Math.max(0,Math.min(1,x));return c*c*(3-2*c);};
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const api=vm.runInNewContext(part('function beginLeenaPass(','function sereinLeenaTrafficCraft(')+';({beginLeenaPass,leenaPassPosition})',{clamp,smoothBerth});
 for(const [top,ey] of [[-280,-65],[-120,65],[-590,-65]]){
  const pilot={x:0,y:0},escort={x:-94,y:ey};
  const pass=api.beginLeenaPass(pilot,escort,{x:-180,y:top,w:360,h:700},12);
  a.ok(pass.until-pass.at>=17);
  a.ok(api.leenaPassPosition(pass,pilot,escort,12).x<-180);
  let previous=null;
  for(let t=12;t<pass.until;t+=.05){
   // Player and escort may continue to fly while the scene plays.
   const dt=t-12;
   const p={x:2*dt,y:60*dt},e={x:p.x-94,y:p.y+ey+Math.sin(dt*.5)*16};
   const pose=api.leenaPassPosition(pass,p,e,t);
   for(const b of [p,e])a.ok(Math.hypot(pose.x-b.x,pose.y-b.y)>=125);
   if(previous)a.ok(pose.x>previous.x);
   previous=pose;
  }
  a.ok(previous.x>pilot.x+180);
 }
});
