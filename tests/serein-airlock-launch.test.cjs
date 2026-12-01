const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(process.env.RIFT_TEST_GAME||__dirname+'/../game.js','utf8');
const clip=(start,end)=>src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)));
test('the Serein docking marker is outside and the freighter is already one-third at the airlock',()=>{
 const v=vm.createContext({z:{cleared:true,inner:246,outer:442,unit:1,gateHalf:110,berth:{x:330,y:0},station:{id:'serein-resupply'}},p:{r:18,x:330,y:0,aim:Math.PI},sereinStoryStation:z=>z?.station?.id==='serein-resupply'&&!z.visit,supplyLocal:(_,x,y)=>({x,y}),supplyRotate:(x,y)=>({x,y}),smoothBerth:x=>x*x*(3-2*x),launchEase:x=>Math.min(1,x)**2,clamp:(x,l,h)=>Math.max(l,Math.min(x,h)),supplyStationSpin:0});
 vm.runInContext(clip('const supplyTouchdownSeconds=','function supplyDockLift')+clip('function supplyAirlockCapture','function supplyDockCheck')+clip('function supplyLaunchPose','const supplyCargoIcons'),v);
 const run=s=>vm.runInContext(s,v);
 a.equal(run('supplyAirlockCapture(z).x'),542);
 a.equal(run('sereinInboundScale(z,{x:580,y:0})'),1);
 a.ok(Math.abs(run('sereinInboundScale(z,{x:454,y:0})')-.33)<.00001);
 a.equal(run('z.docked=true;supplyPlayerScale(z)'),.33);
 a.equal(run('z.lifting={airlock:true,time:0};supplyLaunchPose(z).x'),330);
 a.equal(run('supplyPlayerScale(z)'),.33);
 a.equal(run('z.lifting.time=4.25;supplyLaunchPose(z).x'),480);
 a.equal(run('supplyPlayerScale(z)'),1);
 a.equal(run('z.docked=false;z.lifting=null;z.airlockOutbound=true;p.x=480;supplyPlayerScale(z)'),1);
 a.equal(run('z.visit=true;supplyAirlockCapture(z).x'),414);
});
test('loading bay exit parks the ship; the Launch button, not the iframe, starts the launch',()=>{
 const departure=clip("if(msg.serein==='depart'",'const supplyTouchdownSeconds=');
 a.match(departure,/airlockLaunchReady=true/);a.match(departure,/parkSupplyCraft\(z\)/);
 a.doesNotMatch(departure,/releaseSupplyCraft\(z\)|beginSupplyFarewell\(z\)/);
 a.match(src,/airlockLaunchReady\|\|sereinCargoScene\?\.zone!==zone\).*label='Launch'/);
 a.match(src,/airlockLaunchReady\|\|sereinCargoScene\?\.zone!==z\)\)\)departSupplyBerth\(z\)/);
 a.match(src,/if\(motion\?\.matches\)\{parkSupplyCraft\(z\);releaseSupplyCraft\(z\);return;\}/);
});
